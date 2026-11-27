#!/usr/bin/env python3
"""
offline_make.py — build one TSX short end to end with NO internet.

  python tools/offline_make.py shorts/short-N-<niche>
  python tools/offline_make.py shorts/short-N-<niche> --qa-only      # voice + QA frames, no full render
  python tools/offline_make.py shorts/short-N-<niche> --frames 0,120,300

Steps (stops at the first failure and prints the command that failed):
  1. voice    tools/gen_voice.py --engine piper  (local Piper voice + faster-whisper word times)
              -> shorts/<short>/voice/voice.wav, beats.json word times, <shot>/vo.gen.ts
  2. registry cd remotion && npm run gen
  3. QA       node scripts/frames.mjs <Comp> <frames> --scale=0.5  -> remotion/out/qa/*.png
  4. render   node scripts/render-all.mjs <Comp> --scale=1         -> remotion/out/<Comp>.mp4
  5. mux      ffmpeg video + voice.wav                              -> shorts/<short>/output/<Comp>-voiced.mp4

The composition id comes from beats.json "composition"; the shot folder is found by searching
remotion/src/shots for the .tsx whose compositionConfig has that id.
"""
import argparse
import json
import os
import re
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
REMOTION = os.path.join(ROOT, "remotion")
NPM = "npm.cmd" if os.name == "nt" else "npm"


def run(cmd, cwd=ROOT):
    print("\n$ " + " ".join(cmd), flush=True)
    r = subprocess.run(cmd, cwd=cwd)
    if r.returncode != 0:
        sys.exit(f"\nFAILED (exit {r.returncode}): {' '.join(cmd)}\nFix the error printed above, then re-run.")


def find_shot(comp):
    pat = re.compile(r"id:\s*['\"]" + re.escape(comp) + r"['\"]")
    for dirpath, _dirs, files in os.walk(os.path.join(REMOTION, "src", "shots")):
        for f in files:
            if f.endswith(".tsx"):
                p = os.path.join(dirpath, f)
                if pat.search(open(p, encoding="utf-8").read()):
                    return p
    sys.exit(f"No .tsx under remotion/src/shots has compositionConfig id '{comp}'. "
             f"The id in beats.json 'composition' must match the id in the .tsx exactly.")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("short", help="short folder, e.g. shorts/short-14-venus")
    ap.add_argument("--frames", help="comma list of QA frames (default: 0, every beat start, last)")
    ap.add_argument("--qa-only", action="store_true", help="stop after QA frames")
    ap.add_argument("--skip-voice", action="store_true", help="reuse the existing voice track")
    ap.add_argument("--engine", default="piper", choices=["piper", "edge", "elevenlabs"], help="voice engine (elevenlabs needs ELEVENLABS_API_KEY)")
    a = ap.parse_args()

    short = os.path.abspath(a.short)
    beats_path = os.path.join(short, "beats.json")
    spec_mode = os.path.exists(os.path.join(short, "spec.json"))
    if spec_mode:  # spec.json is the source of truth; beats.json and the TSX stub are regenerated
        run([sys.executable, "tools/build_spec.py", short, "--stage", "beats"])
    elif not os.path.exists(beats_path):
        sys.exit(f"missing {beats_path}")
    beats = json.load(open(beats_path, encoding="utf-8"))
    comp = beats.get("composition") or sys.exit("beats.json needs a \"composition\" field (the TSX id)")
    fps = beats["format"]["fps"]
    last = int(beats["format"]["durationSec"] * fps) - 1
    shot = find_shot(comp)
    print(f"short: {os.path.relpath(short, ROOT)}  composition: {comp}  shot: {os.path.relpath(shot, ROOT)}")

    if spec_mode and a.skip_voice:
        print("note: --skip-voice ignored for spec.json shorts (voice lines are cached, so re-running is cheap)")
    if spec_mode or not a.skip_voice:
        run([sys.executable, "tools/gen_voice.py", "--engine", a.engine, "--beats", beats_path,
             "--emit-ts", os.path.join(os.path.dirname(shot), "vo.gen.ts")])

    if spec_mode:  # real voice timings are known now: retime the scenes
        run([sys.executable, "tools/build_spec.py", short, "--stage", "scenes"])
        gen = open(os.path.join(os.path.dirname(shot), "scenes.gen.ts"), encoding="utf-8").read()
        last = int(re.search(r"TOTAL_FRAMES = (\d+)", gen).group(1)) - 1
    beats = json.load(open(beats_path, encoding="utf-8"))  # real voice timings now
    run([NPM, "run", "gen"], cwd=REMOTION)

    if a.frames:
        frames = a.frames
    else:
        starts = sorted({0, last, *(int(round(l["start"] * fps)) + 15 for l in beats["vo"])})
        frames = ",".join(str(min(f, last)) for f in starts)
    run(["node", "scripts/frames.mjs", comp, frames, "--scale=0.5"], cwd=REMOTION)
    print(f"\nQA frames -> remotion/out/qa/{comp}-f*.png")
    if a.qa_only:
        return

    run(["node", "scripts/render-all.mjs", comp, "--scale=1"], cwd=REMOTION)
    video = os.path.join(REMOTION, "out", f"{comp}.mp4")
    voice = os.path.join(short, "voice", "voice.wav")
    out_dir = os.path.join(short, "output")
    os.makedirs(out_dir, exist_ok=True)
    final = os.path.join(out_dir, f"{comp}-voiced.mp4")
    run(["ffmpeg", "-y", "-v", "error", "-i", video, "-i", voice, "-map", "0:v", "-map", "1:a",
         "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-shortest", final])
    print(f"\nDONE -> {os.path.relpath(final, ROOT)}")


if __name__ == "__main__":
    main()
