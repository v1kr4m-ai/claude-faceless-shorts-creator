#!/usr/bin/env python3
"""
gen_voice.py — ElevenLabs TTS voice track for a TSX short, driven by its beats.json.

Shorts-track voice step. Reads a short's beats.json (vo[] lines with estimated
start/end seconds), generates each line with ElevenLabs text-to-speech (per line, so a
single line can be re-rolled without re-billing the rest), time-fits any clip that
overflows its window (gentle atempo, capped), assembles one timed voice track, and
writes the ACTUAL line timings back into beats.json — the TSX captions retime from it.

LIBRARY-FIRST: generated lines are cached by (index, text-hash); unchanged lines are
never re-billed. --force regenerates everything.

Usage:
  python tools/gen_voice.py --beats shorts/short-1-chess/beats.json
  python tools/gen_voice.py --beats ... --mux remotion/out/Short1Chess.mp4   # + voiced preview
  python tools/gen_voice.py --beats ... --dry-run                            # plan only

ENGINES
  --engine edge (default)        free, no key: Microsoft Edge neural voices via the edge-tts
                                 package (pip install edge-tts). Exact word times from the
                                 WordBoundary events. Unofficial endpoint: may break if Microsoft
                                 changes it (upgrade edge-tts if so).
  --engine elevenlabs            needs ELEVENLABS_API_KEY in .env; exact word times from ElevenLabs.
  --engine piper                 OFFLINE: Piper TTS (local ONNX voice in models/piper/) + faster-whisper
                                 (local model in models/whisper/) for word times. No internet needed
                                 once the models are downloaded (see models/README.md).
ffmpeg/ffprobe on PATH.
Default voice: en-US-GuyNeural (edge) or ElevenLabs premade "Liam" (elevenlabs).
"""
import argparse
import asyncio
import hashlib
import json
import os
import re
import subprocess
import sys
import tempfile
import urllib.error
import urllib.request
import wave

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DEFAULT_VOICE = "TX3LPaxmHKxFdv7VOQHJ"  # ElevenLabs premade "Liam"
DEFAULT_EDGE_VOICE = "en-US-GuyNeural"
DEFAULT_PIPER_VOICE = "en_US-ryan-medium"  # models/piper/<name>.onnx (+ .onnx.json)
WHISPER_SIZE = "base"                      # models/whisper/ (faster-whisper)
DEFAULT_MODEL = "eleven_multilingual_v2"
MAX_ATEMPO = 1.3  # never speed a line up more than 30%


def load_env():
    env = {}
    p = os.path.join(ROOT, ".env")
    if os.path.exists(p):
        for line in open(p, encoding="utf-8"):
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            k, v = line.split("=", 1)
            env[k.strip()] = v.strip().strip('"').strip("'")
    return {**env, **os.environ}


def _rel(path, base=ROOT):
    """Display path relative to base (default: repo root), or absolute if on another drive."""
    try:
        return os.path.relpath(path, base)
    except ValueError:
        return path


def run(cmd):
    r = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
    if r.returncode != 0:
        sys.exit(f"command failed: {' '.join(cmd)}\n{r.stdout}")
    return r.stdout


def probe_duration(path):
    out = run(["ffprobe", "-v", "error", "-show_entries", "format=duration",
               "-of", "default=noprint_wrappers=1:nokey=1", path])
    return float(out.strip())


def tts_line(key, voice, model, text, prev_text, next_text, out_path):
    """TTS with character-level timestamps -> writes the mp3 AND <out_path>.words.json
    (per-word start/end seconds in the RAW clip) so captions can sync exactly.

    `text` may contain eleven_v3 audio tags like [excited] — they steer delivery and are
    FILTERED out of the word map (never captioned). If the model rejects /with-timestamps,
    falls back to plain TTS with an empty word map (captions then use estimated timing)."""
    body = {"text": text, "model_id": model}
    if not model.startswith("eleven_v3"):
        # v3 rejects the classic settings block AND previous/next context stitching;
        # server defaults are right for it
        body["voice_settings"] = {"stability": 0.5, "similarity_boost": 0.75, "style": 0.3,
                                  "use_speaker_boost": True}
        if prev_text:
            body["previous_text"] = prev_text
        if next_text:
            body["next_text"] = next_text

    import base64

    def call(url):
        req = urllib.request.Request(url, data=json.dumps(body).encode(),
                                     headers={"xi-api-key": key, "Content-Type": "application/json"})
        with urllib.request.urlopen(req, timeout=180) as r:
            ctype = r.headers.get("Content-Type", "")
            raw = r.read()
        return json.loads(raw) if "json" in ctype else raw

    base = f"https://api.elevenlabs.io/v1/text-to-speech/{voice}"
    try:
        resp = call(f"{base}/with-timestamps?output_format=mp3_44100_128")
        audio = base64.b64decode(resp["audio_base64"])
        align = resp.get("alignment") or {}
        words = chars_to_words(align.get("characters", []),
                               align.get("character_start_times_seconds", []),
                               align.get("character_end_times_seconds", []))
    except urllib.error.HTTPError as e:
        detail = e.read().decode()[:500]
        if e.code in (400, 404, 422):  # model may not support timestamps — plain fallback
            print(f"    (with-timestamps not available: {e.code}; falling back to plain TTS)")
            try:
                audio = call(f"{base}?output_format=mp3_44100_128")
                words = []
            except urllib.error.HTTPError as e2:
                sys.exit(f"ElevenLabs TTS failed ({e2.code}) for: {text!r}\n{e2.read().decode()[:500]}")
        else:
            sys.exit(f"ElevenLabs TTS failed ({e.code}) for: {text!r}\n{detail}")

    # audio tags ([excited], [pause]…) are delivery directions, not spoken words
    words = [w for w in words if not (w["w"].startswith("[") or w["w"].endswith("]"))]
    with open(out_path, "wb") as f:
        f.write(audio)
    with open(out_path + ".words.json", "w", encoding="utf-8") as f:
        json.dump(words, f, ensure_ascii=False)


def edge_tts_line(text, voice, out_path):
    """Free engine: Microsoft Edge neural TTS via edge-tts. Writes the mp3 AND
    <out_path>.words.json with per-word start/end seconds (from WordBoundary events),
    the same shape tts_line() writes, so the rest of the pipeline is unchanged."""
    import edge_tts

    async def run_tts():
        audio, words = bytearray(), []
        comm = edge_tts.Communicate(text, voice, boundary="WordBoundary")
        async for ev in comm.stream():
            if ev["type"] == "audio":
                audio += ev["data"]
            elif ev["type"] == "WordBoundary":
                s = ev["offset"] / 1e7  # 100-ns ticks -> seconds
                e = (ev["offset"] + ev["duration"]) / 1e7
                words.append({"w": ev["text"], "start": round(s, 3), "end": round(e, 3)})
        return bytes(audio), words

    audio, words = asyncio.run(run_tts())
    if not audio:
        sys.exit(f"edge-tts returned no audio for: {text!r} (voice {voice})")
    with open(out_path, "wb") as f:
        f.write(audio)
    with open(out_path + ".words.json", "w", encoding="utf-8") as f:
        json.dump(words, f, ensure_ascii=False)


_PIPER_CACHE, _WHISPER_CACHE = {}, {}


def piper_model_path(voice):
    return os.path.join(ROOT, "models", "piper", f"{voice}.onnx")


def require_offline_models(voice):
    """Fail early and clearly if the offline models were never downloaded."""
    vp = piper_model_path(voice)
    wdir = os.path.join(ROOT, "models", "whisper")
    missing = []
    if not os.path.exists(vp) or not os.path.exists(vp + ".json"):
        missing.append(f"Piper voice {voice} (expected {vp} and .onnx.json)")
    if not os.path.isdir(wdir):
        missing.append(f"Whisper model in {wdir}")
    if missing:
        sys.exit("OFFLINE ENGINE: missing models, nothing downloaded or run:\n  - "
                 + "\n  - ".join(missing) + "\nSee models/README.md (one-time download, needs internet).")


def align_words_to_script(text, heard):
    """Use the SCRIPT's spelling with Whisper's TIMING. Whisper mishears words (e.g. 'Pawn' ->
    'Haunt'), so its text is discarded. If word counts match, pair them one-to-one; otherwise
    spread the script words across Whisper's speech span in proportion to their length."""
    script = [t for t in text.split() if t]
    if not script or not heard:
        return []
    if len(heard) == len(script):
        return [{"w": s, "start": round(a, 3), "end": round(b, 3)}
                for s, (a, b) in zip(script, heard)]
    t0, t1 = heard[0][0], heard[-1][1]
    total = sum(len(s) for s in script)
    out, cursor = [], t0
    for s in script:
        dur = (t1 - t0) * len(s) / total
        out.append({"w": s, "start": round(cursor, 3), "end": round(cursor + dur, 3)})
        cursor += dur
    return out


def piper_line(text, voice, out_path):
    """Offline engine: Piper speech -> wav -> mp3, plus word times from faster-whisper run
    LOCALLY on that audio. Writes <out_path> and <out_path>.words.json (same shape as the
    other engines), so the rest of the pipeline is unchanged. No network access."""
    from piper import PiperVoice
    from faster_whisper import WhisperModel

    if voice not in _PIPER_CACHE:
        _PIPER_CACHE[voice] = PiperVoice.load(piper_model_path(voice), use_cuda=False)
    if "m" not in _WHISPER_CACHE:
        _WHISPER_CACHE["m"] = WhisperModel(
            WHISPER_SIZE, device="cpu", compute_type="int8",
            download_root=os.path.join(ROOT, "models", "whisper"), local_files_only=True)

    with tempfile.TemporaryDirectory() as td:
        wav = os.path.join(td, "speech.wav")
        with wave.open(wav, "wb") as wf:
            _PIPER_CACHE[voice].synthesize_wav(text, wf)
        run(["ffmpeg", "-y", "-v", "error", "-i", wav, "-codec:a", "libmp3lame", "-q:a", "2", out_path])

        segments, _info = _WHISPER_CACHE["m"].transcribe(wav, language="en", word_timestamps=True)
        heard = []  # (start, end) of every word Whisper found; its spelling is not trusted
        for seg in segments:
            for w in seg.words or []:
                if w.word.strip():
                    heard.append((w.start, w.end))
    words = align_words_to_script(text, heard)

    if not words:
        print(f"    (whisper found no words for: {text!r}; captions will use estimated timing)")
    with open(out_path + ".words.json", "w", encoding="utf-8") as f:
        json.dump(words, f, ensure_ascii=False)


def strip_audio_tags(text):
    """ElevenLabs v3 audio tags ([excited], [pause]) are not understood by edge-tts; drop them."""
    return re.sub(r"\s{2,}", " ", re.sub(r"\[[^\]]*\]", "", text)).strip()


def chars_to_words(chars, starts, ends):
    """Collapse character alignment into [{w, start, end}] (whitespace-delimited)."""
    words, cur, w_start, w_end = [], "", None, None
    for ch, s, e in zip(chars, starts, ends):
        if ch.isspace():
            if cur:
                words.append({"w": cur, "start": round(w_start, 3), "end": round(w_end, 3)})
                cur, w_start = "", None
            continue
        if not cur:
            w_start = s
        cur += ch
        w_end = e
    if cur:
        words.append({"w": cur, "start": round(w_start, 3), "end": round(w_end, 3)})
    return words


def emit_ts(vo, path):
    """Write the generated VO (with exact word times) as a TS module the shot imports."""
    lines = ["// AUTO-GENERATED by tools/gen_voice.py — do not edit.",
             "// Word times are the REAL engine alignment (ElevenLabs or edge-tts); captions sync exactly.",
             "import type { VoLine } from '../../lib/shorts';", "",
             "export const VO: VoLine[] = ["]
    for line in vo:
        esc = line["text"].replace("\\", "\\\\").replace("'", "\\'")
        ws = ", ".join(
            "{ w: '%s', start: %s, end: %s }" % (w["w"].replace("\\", "\\\\").replace("'", "\\'"), w["start"], w["end"])
            for w in line.get("words", []))
        lines.append(f"  {{ text: '{esc}', start: {line['start']}, end: {line['end']}, words: [{ws}] }},")
    lines += ["];", ""]
    with open(path, "w", encoding="utf-8") as f:
        f.write("\n".join(lines))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--beats", required=True, help="path to the short's beats.json")
    ap.add_argument("--engine", choices=["edge", "piper", "elevenlabs"], default="edge",
                    help="TTS engine: edge (free, online; default), piper (offline, local models), "
                         "elevenlabs (paid, online, key needed)")
    ap.add_argument("--voice", default=None,
                    help="voice id (elevenlabs) or ShortName (edge, e.g. en-US-GuyNeural)")
    ap.add_argument("--model", default=DEFAULT_MODEL)
    ap.add_argument("--mux", help="optional rendered mp4 to mux the voice onto (-voiced.mp4)")
    ap.add_argument("--emit-ts", help="write the VO (with exact word times) as a TS module, e.g. remotion/src/shots/short-2/vo.gen.ts")
    ap.add_argument("--force", action="store_true")
    ap.add_argument("--dry-run", action="store_true")
    args = ap.parse_args()
    if args.voice is None:
        args.voice = {"edge": DEFAULT_EDGE_VOICE, "piper": DEFAULT_PIPER_VOICE}.get(args.engine, DEFAULT_VOICE)
    if args.engine == "piper":
        require_offline_models(args.voice)

    beats_path = os.path.abspath(args.beats)
    beats = json.load(open(beats_path, encoding="utf-8"))
    vo = beats["vo"]
    total = float(beats["format"]["durationSec"])
    vdir = os.path.join(os.path.dirname(beats_path), "voice")
    os.makedirs(vdir, exist_ok=True)

    key = None
    if args.engine == "elevenlabs":
        key = load_env().get("ELEVENLABS_API_KEY")
        if not key and not args.dry_run:
            sys.exit("ELEVENLABS_API_KEY not found in .env (or use --engine edge for the free voice)")

    fitted = []  # (path, start_sec, fitted_dur)
    print(f"{'line':4s} {'start':>6s} {'window':>6s} {'clip':>6s} {'tempo':>5s}  text")
    for i, line in enumerate(vo):
        start = float(line["start"])
        next_start = float(vo[i + 1]["start"]) if i + 1 < len(vo) else total - 0.3
        window = next_start - start - 0.05
        tts_text = line.get("tts", line["text"])  # optional tagged/phonetic variant for TTS
        if args.engine in ("edge", "piper"):
            tts_text = strip_audio_tags(tts_text)
        h = hashlib.sha1(f"{args.engine}|{args.voice}|{args.model}|{tts_text}".encode()).hexdigest()[:8]
        raw = os.path.join(vdir, f"line-{i:02d}-{h}.mp3")
        fit = os.path.join(vdir, f"line-{i:02d}-{h}-fit.wav")

        if args.dry_run:
            print(f"{i:4d} {start:6.2f} {window:6.2f}      ?     ?  {tts_text}")
            continue

        if args.force or not os.path.exists(raw) or not os.path.exists(raw + ".words.json"):
            prev_text = vo[i - 1].get("tts", vo[i - 1]["text"]) if i > 0 else None
            next_text = vo[i + 1].get("tts", vo[i + 1]["text"]) if i + 1 < len(vo) else None
            if args.engine == "edge":
                edge_tts_line(tts_text, args.voice, raw)
            elif args.engine == "piper":
                piper_line(tts_text, args.voice, raw)
            else:
                tts_line(key, args.voice, args.model, tts_text, prev_text, next_text, raw)

        dur = probe_duration(raw)
        tempo = 1.0
        if dur > window:
            tempo = min(MAX_ATEMPO, dur / window)
        if args.force or not os.path.exists(fit):
            run(["ffmpeg", "-y", "-v", "error", "-i", raw,
                 "-filter:a", f"atempo={tempo:.4f}", "-ar", "44100", "-ac", "2", fit])
        fdur = probe_duration(fit)
        overflow = " OVERFLOW" if fdur > window + 0.05 else ""
        print(f"{i:4d} {start:6.2f} {window:6.2f} {fdur:6.2f} {tempo:5.2f}  {line['text']}{overflow}")
        line["end"] = round(start + fdur, 2)
        # exact word times: raw alignment, scaled by the tempo fit, offset to global
        raw_words = json.load(open(raw + ".words.json", encoding="utf-8"))
        line["words"] = [{"w": w["w"],
                          "start": round(start + w["start"] / tempo, 3),
                          "end": round(start + w["end"] / tempo, 3)} for w in raw_words]
        fitted.append((fit, start, fdur))

    if args.dry_run:
        return

    # assemble: delay each line to its start, sum (lines never overlap), pad to length
    voice_wav = os.path.join(vdir, "voice.wav")
    inputs, parts = [], []
    for j, (path, start, _d) in enumerate(fitted):
        inputs += ["-i", path]
        ms = int(round(start * 1000))
        parts.append(f"[{j}:a]adelay={ms}|{ms}[a{j}]")
    chain = "".join(f"[a{j}]" for j in range(len(fitted)))
    fc = ";".join(parts) + f";{chain}amix=inputs={len(fitted)}:normalize=0,apad,atrim=0:{total}," \
         f"loudnorm=I=-16:TP=-1.5:LRA=11[out]"
    run(["ffmpeg", "-y", "-v", "error", *inputs, "-filter_complex", fc,
         "-map", "[out]", "-ar", "44100", "-ac", "2", voice_wav])
    print(f"voice track -> {_rel(voice_wav, ROOT)}")

    beats["voiceStatus"] = f"{args.engine}:{args.voice}"
    json.dump(beats, open(beats_path, "w", encoding="utf-8"), indent=2, ensure_ascii=False)
    print(f"actual line timings + word maps written back -> {_rel(beats_path, ROOT)}")

    if args.emit_ts:
        emit_ts(vo, rp := os.path.abspath(args.emit_ts))
        print(f"VO TS module -> {_rel(rp, ROOT)}")

    if args.mux:
        out = os.path.splitext(args.mux)[0] + "-voiced.mp4"
        run(["ffmpeg", "-y", "-v", "error", "-i", args.mux, "-i", voice_wav,
             "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k",
             "-t", str(total), out])
        print(f"voiced preview -> {_rel(out, ROOT)}")


if __name__ == "__main__":
    main()
