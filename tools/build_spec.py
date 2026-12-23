#!/usr/bin/env python3
"""
build_spec.py — turn a small spec.json into everything the renderer needs.

The ONLY file a human/AI edits is  shorts/short-N-<slug>/spec.json .
Everything else is GENERATED and must never be hand-edited:
  shorts/short-N-<slug>/beats.json            (voice lines + real word times)
  remotion/src/shots/short-N/ShortN<Slug>.tsx (tiny stub)
  remotion/src/shots/short-N/scenes.gen.ts    (scene timings)
  remotion/src/shots/short-N/vo.gen.ts        (written by gen_voice.py)

  python tools/build_spec.py shorts/short-N-<slug> --check     # validate only
  python tools/build_spec.py shorts/short-N-<slug> --stage beats
  python tools/build_spec.py shorts/short-N-<slug> --stage scenes   # after the voice step

spec.json:
{
  "title": "A Day on Venus",
  "facts": ["Venus takes 243 Earth days to spin once.", "Venus takes 225 Earth days to orbit the Sun."],
  "scenes": [
    {"type": "hook", "title": ["A day on Venus", "> its year"], "say": "A day on Venus is longer than its year."},
    {"type": "number", "kicker": "1 spin", "value": 243, "label": "Earth days", "say": "..."},
    ...
  ]
}
"facts" = the facts the USER gave, copied word for word (never invent; ask the user if missing).
Every scene needs "say" (the narration, 1-2 short sentences) and "source" (a 3+ word phrase
copied word for word from "facts" that the scene is based on).
First scene must be type "hook". 3 to 8 scenes.

Scene types and their fields (all optional unless marked *):
  hook       title* [line1, line2]   sub
  number     value* (number)  label*  unit ("%", "x", ...)  kicker  stamp
  compare    bars* [{label, value}] (2-4)  unit  kicker  stamp
  points     items* [text] (2-5)  kicker
  flow       items* [text] (2-5)  kicker       (boxes joined by arrows)
  ring       percent* (0-100)  label*  kicker  stamp
  statement  text* [line1, line2, ...] (1-3 short lines)  kicker
  diagram    nodes* [{icon, label}] (2-5)  links [{from, to, label, tunnel}]  kicker     (animated network/process)
  terminal   lines* [{text, kind: cmd|out}] (1-6)  label (window title)  kicker          (typed commands)
  cycle      nodes* [{icon, label}] (3-5)  label (centre text)  kicker                    (a loop of stages)
  trend      series* [{label, value}] (3-7)  unit  kicker                                 (a line that draws itself)
  steps      cards* [{icon, label}] (2-4)  kicker                                         (icon cards in order)
  hook may also have "icon" (a Lucide icon name). icons are Lucide names: Server, Laptop, Lock, Cloud, Droplets ...
Top-level "mood": one of styles/moods.json (palette, font, particles and how words arrive, from the style library).
Any scene may have "color": "#hex", "art": "<drawing>", and "cues" (visuals on a spoken word, see tools/cues.py).
Top level: "host": "<drawing>" keeps one drawing on screen for the whole video (it reacts to the cues);
"auto_cues": false turns off the cues found automatically in the narration.
"""
import argparse
import json
import math
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import cues as cue_lib  # noqa: E402  (visuals synced to the narration)

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FPS = 30
WPS = 2.5          # estimated words/sec used BEFORE the real voice exists
LOOP_SEC = 1.0     # last second repeats the hook so the video loops
TYPES = {
    "hook": ["title"], "number": ["value", "label"], "compare": ["bars"], "points": ["items"],
    "flow": ["items"], "ring": ["percent", "label"], "statement": ["text"],
    # animated visuals (remotion/src/lib/visuals.tsx)
    "diagram": ["nodes"], "terminal": ["lines"], "cycle": ["nodes"], "trend": ["series"], "steps": ["cards"],
    # added for Cursed PPTMaker: a table that fills row by row, and a picture (media/<image>) with a slow push-in
    "table": ["header", "rows"], "photo": ["image"],
}
_ICONS = None


def icon_names():
    """All Lucide icon names (read from the installed package), or None if it is not installed."""
    global _ICONS
    if _ICONS is None:
        p = os.path.join(ROOT, "remotion", "node_modules", "lucide-react", "dist", "lucide-react.d.ts")
        try:
            _ICONS = set(re.findall(r"declare const (\w+):", open(p, encoding="utf-8").read())) or False
        except OSError:
            _ICONS = False
    return _ICONS or None


def moods():
    try:
        return json.load(open(os.path.join(ROOT, "styles", "moods.json"), encoding="utf-8"))
    except (OSError, ValueError):
        return {}


def check_visual(i, t, s):
    """Fields of the animated scene types."""
    where = f"scene {i} ({t})"
    icons = icon_names()

    def icon_ok(name):
        if not isinstance(name, str) or not name.strip():
            fail(f"{where}: every icon must be a Lucide icon name such as \"Server\"")
        if icons and name not in icons:
            import difflib
            near = difflib.get_close_matches(name, sorted(icons), n=3, cutoff=0.5)
            fail(f"{where}: icon {name!r} is not a Lucide icon name" + (f"; did you mean {near}?" if near else ""))

    if t in ("diagram", "cycle"):
        lo = 2 if t == "diagram" else 3
        nodes = s["nodes"]
        if not (isinstance(nodes, list) and lo <= len(nodes) <= 5 and all(
                isinstance(n, dict) and isinstance(n.get("label"), str) and n["label"].strip() for n in nodes)):
            fail(f"{where}: 'nodes' must be {lo}-5 items like {{\"icon\": \"Server\", \"label\": \"Server\"}}")
        for n in nodes:
            icon_ok(n.get("icon"))
        for l in s.get("links", []) or []:
            if not (isinstance(l, dict) and isinstance(l.get("from"), int) and isinstance(l.get("to"), int)
                    and 0 <= l["from"] < len(nodes) and 0 <= l["to"] < len(nodes) and l["from"] != l["to"]):
                fail(f"{where}: each link needs 'from' and 'to' as node numbers (0 is the first node)")
    elif t == "terminal":
        ln = s["lines"]
        if not (isinstance(ln, list) and 1 <= len(ln) <= 6 and all(isinstance(x, dict) and isinstance(x.get("text"), str) and x["text"].strip() for x in ln)):
            fail(f"{where}: 'lines' must be 1-6 items like {{\"text\": \"ssh -L 8080:localhost:80 me@host\", \"kind\": \"cmd\"}} (kind cmd or out)")
    elif t == "trend":
        se = s["series"]
        if not (isinstance(se, list) and 3 <= len(se) <= 7 and all(
                isinstance(x, dict) and isinstance(x.get("label"), str) and isinstance(x.get("value"), (int, float)) for x in se)):
            fail(f"{where}: 'series' must be 3-7 items like {{\"label\": \"2020\", \"value\": 12}}")
    elif t == "steps":
        cd = s["cards"]
        if not (isinstance(cd, list) and 2 <= len(cd) <= 4 and all(
                isinstance(x, dict) and isinstance(x.get("label"), str) and x["label"].strip() for x in cd)):
            fail(f"{where}: 'cards' must be 2-4 items like {{\"icon\": \"Lock\", \"label\": \"Encrypt\"}}")
        for x in cd:
            icon_ok(x.get("icon"))
    elif t == "table":
        h, rows = s["header"], s["rows"]
        cell = lambda c: isinstance(c, (str, int, float)) and str(c).strip()
        if not (isinstance(h, list) and 2 <= len(h) <= 4 and all(cell(x) for x in h)):
            fail(f"{where}: 'header' must be 2-4 short column names")
        if not (isinstance(rows, list) and 2 <= len(rows) <= 6 and all(
                isinstance(r, list) and len(r) == len(h) and all(cell(c) for c in r) for r in rows)):
            fail(f"{where}: 'rows' must be 2-6 rows, each with {len(h)} short cells")
    elif t == "photo":
        img = s["image"]
        if not (isinstance(img, str) and os.path.isfile(os.path.join(ROOT, "media", img))):
            fail(f"{where}: image {img!r} not found under media/ (path is relative to media/)")
    if t == "hook" and s.get("icon"):
        icon_ok(s["icon"])


def fail(msg):
    sys.exit(f"SPEC ERROR: {msg}")


def load(short_dir):
    p = os.path.join(short_dir, "spec.json")
    if not os.path.exists(p):
        fail(f"{p} not found")
    text = open(p, encoding="utf-8-sig").read()
    if not text.strip():
        fail("spec.json is EMPTY. Write the whole file with the Write tool (not echo/cat/redirects).")
    try:
        return json.loads(text)
    except json.JSONDecodeError as e:
        first = e
    # Small models often write the file with echo, which leaves literal \n and \" in it.
    # Repair the usual damage; if it still fails, report the ORIGINAL error.
    fixed = text.strip().strip("'").replace("\\n", "\n").replace('\\"', '"')
    fixed = re.sub(r",(\s*[}\]])", r"\1", fixed)  # trailing commas
    try:
        spec = json.loads(fixed)
        open(p, "w", encoding="utf-8").write(json.dumps(spec, indent=2, ensure_ascii=False) + "\n")
        print("note: spec.json had escape damage (literal \\n); repaired and re-saved it.")
        return spec
    except json.JSONDecodeError:
        fail(f"spec.json is not valid JSON: {first}. Write the whole file again with the Write tool "
             "(never echo, cat or heredoc). Use double quotes only.")


def names(short_dir):
    m = re.match(r"short-(\d+)-([a-z0-9]+)$", os.path.basename(os.path.normpath(short_dir)))
    if not m:
        fail("folder must be named short-<number>-<oneword> (use tools/new_short.py)")
    n, slug = int(m.group(1)), m.group(2)
    return n, slug, f"Short{n}{slug.capitalize()}", os.path.join(ROOT, "remotion", "src", "shots", f"short-{n}")


STOP = set("""about after again against always another around because before being between both could
doing during every first found great having into itself later might never other others should since
still their there these they those through under until using various very what when where whether which
while whose would your you're really actually""".split())


def words(text):
    return re.findall(r"[a-z0-9']+", str(text).lower())


def stem(w):
    return w[:-2] if w.endswith("es") and len(w) > 5 else (w[:-1] if w.endswith("s") and len(w) > 4 else w)


_ONES = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split()
_TENS = "_ _ twenty thirty forty fifty sixty seventy eighty ninety".split()


def number_words(n):
    """English words of a whole number, so a fact's "60,000" grounds a spoken "sixty thousand"."""
    if n < 20:
        return [_ONES[n]]
    if n < 100:
        return [_TENS[n // 10]] + (number_words(n % 10) if n % 10 else [])
    for size, name in ((10**9, "billion"), (10**6, "million"), (1000, "thousand"), (100, "hundred")):
        if n >= size:
            return number_words(n // size) + [name] + (number_words(n % size) if n % size else [])


def check_grounding(spec, scenes):
    """Scenes may only say what the user's facts support. Catches invented facts."""
    facts = spec.get("facts")
    if not isinstance(facts, list) or not facts or not all(isinstance(f, str) and f.strip() for f in facts):
        fail("spec.json needs \"facts\": a list of the facts the USER gave you, copied word for word. "
             "If the user gave only a topic, ask them for the facts. Do not invent facts.")
    fact_text = " ".join(words(" ".join(facts)))
    fact_words = {stem(w) for w in words(" ".join(facts))}
    for num in re.findall(r"\d[\d,]*", " ".join(facts)):
        fact_words |= set(number_words(int(num.replace(",", "")[:13])))
    for i, s in enumerate(scenes, 1):
        src = s.get("source")
        if not isinstance(src, str) or len(words(src)) < 3:
            fail(f"scene {i}: needs \"source\": a phrase of 3+ words copied word for word from \"facts\".")
        if " ".join(words(src)) not in fact_text:
            fail(f"scene {i}: \"source\" ({src!r}) is not found in \"facts\". Copy the phrase exactly from facts.")
        own = set()
        for k in ("title", "label", "kicker", "text", "items", "bars", "stamp", "sub", "header", "rows", "caption"):
            own |= {stem(w) for w in words(json.dumps(s.get(k, ""), ensure_ascii=False))}
        unknown = sorted({w for w in words(s["say"]) if len(w) >= 5 and w not in STOP
                          and stem(w) not in fact_words and stem(w) not in own})
        total = len([w for w in words(s["say"]) if len(w) >= 5 and w not in STOP])
        if len(unknown) >= 3 and total and len(unknown) / total > 0.5:
            fail(f"scene {i}: 'say' contains words that are not in the user's facts: {unknown}. "
                 "Say only what the facts support. Remove the extra claims (do not invent facts).")


def validate(spec):
    if "_todo" in spec or not spec.get("scenes"):
        fail("spec.json is still the empty PLACEHOLDER. Write the whole file with your scenes "
             "(format in OLLAMA.md) using the Write tool, then run this again.")
    tpl = os.path.join(ROOT, "shorts", "short-0-template", "spec.json")
    if os.path.exists(tpl) and spec.get("scenes") == json.load(open(tpl, encoding="utf-8")).get("scenes"):
        fail("spec.json is just the Venus example. Write your own scenes for your topic.")
    scenes = spec.get("scenes")
    if not isinstance(scenes, list) or not (3 <= len(scenes) <= 60):
        fail("'scenes' must be a list of 3 to 60 scenes")
    for i, s in enumerate(scenes):
        t = s.get("type")
        if t not in TYPES:
            fail(f"scene {i + 1}: type '{t}' is not one of {sorted(TYPES)}")
        if i == 0 and t != "hook":
            fail("scene 1 must be type 'hook'")
        if not isinstance(s.get("say"), str) or len(s["say"].split()) < 3:
            fail(f"scene {i + 1} ({t}): 'say' must be a sentence of at least 3 words")
        if len(s["say"].split()) > 32:
            fail(f"scene {i + 1} ({t}): 'say' is over 32 words; split it into two scenes")
        for k in TYPES[t]:
            if k not in s or s[k] in (None, "", []):
                fail(f"scene {i + 1} ({t}): missing required field '{k}'")
        if t == "number" and not isinstance(s["value"], (int, float)):
            fail(f"scene {i + 1}: 'value' must be a number, not text")
        if t == "ring" and not isinstance(s["percent"], (int, float)):
            fail(f"scene {i + 1}: 'percent' must be a number 0-100")
        if t == "compare":
            ok = isinstance(s["bars"], list) and 2 <= len(s["bars"]) <= 4 and all(
                isinstance(b, dict) and "label" in b and isinstance(b.get("value"), (int, float)) for b in s["bars"])
            if not ok:
                fail(f"scene {i + 1}: 'bars' must be 2-4 items like {{\"label\": \"A\", \"value\": 10}}")
        if t in ("points", "flow") and not (isinstance(s["items"], list) and 2 <= len(s["items"]) <= 5):
            fail(f"scene {i + 1}: 'items' must be a list of 2-5 short texts")
        if t == "hook" and not (isinstance(s["title"], list) and 1 <= len(s["title"]) <= 2):
            fail("hook 'title' must be a list of 1-2 short lines")
        if s.get("art") and not os.path.exists(os.path.join(ROOT, "remotion", "src", "art", f"{s['art']}.tsx")):
            fail(f"scene {i + 1}: art '{s['art']}' has no drawing in remotion/src/art/")
        if t == "statement" and not (isinstance(s["text"], list) and 1 <= len(s["text"]) <= 3):
            fail(f"scene {i + 1}: 'text' must be a list of 1-3 short lines")
        check_visual(i + 1, t, s)
    mood = spec.get("mood")
    if mood and moods() and mood not in moods():
        fail(f"mood {mood!r} is not one of {sorted(moods())}")
    host = spec.get("host")
    if host and not os.path.exists(os.path.join(ROOT, "remotion", "src", "art", f"{host}.tsx")):
        fail(f"host '{host}' has no drawing in remotion/src/art/")
    cue_lib.validate_cues(scenes, fail)
    check_grounding(spec, scenes)
    return scenes


def stage_beats(short_dir, spec, scenes):
    n, slug, comp, shot_dir = names(short_dir)
    vo, t = [], 0.4
    for s in scenes:
        dur = len(s["say"].split()) / WPS
        vo.append({"beat": s["type"], "text": s["say"], "start": round(t, 2), "end": round(t + dur, 2)})
        t += dur + 0.35
    last_end = vo[-1]["end"]
    # generous: the voice track must be at least as long as the final video
    dur_sec = math.ceil(last_end + 2.4)
    beats = {"id": os.path.basename(os.path.normpath(short_dir)), "title": spec.get("title", slug), "composition": comp,
             "format": {"width": 1080, "height": 1920, "fps": FPS, "durationSec": dur_sec},
             "voiceStatus": "none", "vo": vo}
    json.dump(beats, open(os.path.join(short_dir, "beats.json"), "w", encoding="utf-8"), indent=2, ensure_ascii=False)
    os.makedirs(shot_dir, exist_ok=True)
    write_stub(shot_dir, comp, dur_sec)
    vo_ts = os.path.join(shot_dir, "vo.gen.ts")
    if not os.path.exists(vo_ts):
        open(vo_ts, "w", encoding="utf-8").write(
            "// AUTO-GENERATED — do not edit.\nimport type { VoLine } from '../../lib/shorts';\nexport const VO: VoLine[] = [];\n")
    write_scenes(shot_dir, spec, scenes, vo, dur_sec)
    print(f"beats.json written ({len(vo)} voice lines, est. {dur_sec}s)  composition: {comp}")


def stage_scenes(short_dir, spec, scenes):
    n, slug, comp, shot_dir = names(short_dir)
    bp = os.path.join(short_dir, "beats.json")
    beats = json.load(open(bp, encoding="utf-8"))
    vo = beats["vo"]
    if len(vo) != len(scenes):
        fail("beats.json out of date: run  python tools/build_spec.py <short> --stage beats  again")
    last_end = vo[-1]["end"]
    voice_total = beats["format"]["durationSec"]
    dur_sec = min(voice_total, math.ceil((last_end + 0.8 + LOOP_SEC) * FPS) / FPS)
    write_stub(shot_dir, comp, round(dur_sec, 3))
    write_scenes(shot_dir, spec, scenes, vo, dur_sec)
    print(f"scenes.gen.ts written: {len(scenes)} scenes, video {dur_sec:.2f}s")


def write_scenes(shot_dir, spec, scenes, vo, dur_sec):
    windows = [(l["start"], l["end"]) for l in vo]
    total = int(round(dur_sec * FPS))
    loop = int(LOOP_SEC * FPS)
    starts = [0] + [max(1, int(round((w[0] - 0.15) * FPS))) for w in windows[1:]]
    out = []
    for i, s in enumerate(scenes):
        end = starts[i + 1] if i + 1 < len(scenes) else total - loop
        d = {k: v for k, v in s.items() if k not in ("say", "cues")}
        if spec.get("mood"):
            d["mood"] = spec["mood"]
        d["from"], d["dur"] = starts[i], max(1, end - starts[i])
        out.append(d)
    body = ("// AUTO-GENERATED by tools/build_spec.py — do not edit.\n"
            "import type { Cue, SpecScene } from '../../lib/spec';\n"
            f"export const SCENES: SpecScene[] = {json.dumps(out, ensure_ascii=False)};\n"
            f"export const CUES: Cue[] = {json.dumps(cue_lib.build(spec, scenes, vo, starts, total - loop), ensure_ascii=False)};\n"
            f"export const HOST = {json.dumps(spec.get('host') or '')};\n"
            f"export const LOOP_FRAMES = {loop};\nexport const TOTAL_FRAMES = {total};\n")
    open(os.path.join(shot_dir, "scenes.gen.ts"), "w", encoding="utf-8").write(body)


def write_stub(shot_dir, comp, dur_sec):
    src = f"""// AUTO-GENERATED by tools/build_spec.py — do not edit. Edit shorts/*/spec.json instead.
import React from 'react';
import {{ SpecShort }} from '../../lib/spec';
import {{ VO }} from './vo.gen';
import {{ SCENES, CUES, HOST, LOOP_FRAMES, TOTAL_FRAMES }} from './scenes.gen';

export const compositionConfig = {{
  id: '{comp}',
  durationInSeconds: {dur_sec},
  fps: {FPS},
  width: 1080,
  height: 1920,
}};

const {comp}: React.FC = () => (
  <SpecShort scenes={{SCENES}} cues={{CUES}} host={{HOST}} vo={{VO}} loopFrames={{LOOP_FRAMES}} totalFrames={{TOTAL_FRAMES}} />
);

export default {comp};
"""
    open(os.path.join(shot_dir, f"{comp}.tsx"), "w", encoding="utf-8").write(src)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("short")
    ap.add_argument("--stage", choices=["beats", "scenes"])
    ap.add_argument("--check", action="store_true")
    a = ap.parse_args()
    short = os.path.abspath(a.short)
    spec = load(short)
    scenes = validate(spec)
    names(short)
    if a.check or not a.stage:
        print(f"spec OK: {len(scenes)} scenes")
        return
    (stage_beats if a.stage == "beats" else stage_scenes)(short, spec, scenes)


if __name__ == "__main__":
    main()
