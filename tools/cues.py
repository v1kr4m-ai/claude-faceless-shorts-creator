#!/usr/bin/env python3
"""
cues.py — visuals synced to the narration, word by word.

A cue fires on the frame a word is spoken:
  zoom   the camera pushes into a part of the drawing ("heart")        target
  pulse  rings ripple out of a part (all its points)                    target
  count  numbered badges pop onto each point of a part ("eight arms")   target
  flow   a colour flows through the drawing ("blue blood")              color
  pop    a card pops up beside the drawing (a metal's element tile,     text, sub, icon, style
         a name tag, or a bouncing picture)                             (element | tag | icon)
  shake  a small camera shake (impacts)
  flash  a white flash (a reveal)

spec.json can list cues per scene ("cues": [{"word": "blue", "do": "flow", "color": "#3a8dff"}]).
On top of those, auto cues are found in every scene's narration (turn off with "auto_cues": false):
  a part the drawing names in its `anchors` -> zoom (first time) / pulse, or count after a number word
  a colour word -> flow;  a metal or element -> element tile;  a common thing -> picture pop.

Cues come out in GLOBAL frames, with targets resolved to points in the drawing's 1080x760 box.
"""
import json
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FPS = 30
KINDS = {"zoom": 1.9, "pulse": 1.3, "count": 1.4, "flow": 2.2, "pop": 2.6, "shake": 0.5, "flash": 0.35}
LEAD = 2  # frames before the word: the eye should land as the ear does

COLOURS = {"blue": "#3a8dff", "red": "#ff4d5e", "green": "#3ccf7a", "yellow": "#ffd23f", "orange": "#ff9a3c",
           "purple": "#a66bff", "violet": "#a66bff", "pink": "#ff7ab8", "brown": "#b07a4a", "golden": "#f5c542",
           "white": "#f4f7ff", "black": "#3a3f4a", "grey": "#9aa3ad", "gray": "#9aa3ad", "turquoise": "#3fd6c6",
           "crimson": "#e0244a", "scarlet": "#ff3b30", "indigo": "#5a5cff", "cyan": "#3fd8ff"}
ELEMENTS = {"hydrogen": ("H", 1), "helium": ("He", 2), "lithium": ("Li", 3), "carbon": ("C", 6), "nitrogen": ("N", 7),
            "oxygen": ("O", 8), "sodium": ("Na", 11), "magnesium": ("Mg", 12), "aluminium": ("Al", 13),
            "aluminum": ("Al", 13), "silicon": ("Si", 14), "phosphorus": ("P", 15), "sulfur": ("S", 16),
            "sulphur": ("S", 16), "potassium": ("K", 19), "calcium": ("Ca", 20), "titanium": ("Ti", 22),
            "vanadium": ("V", 23), "chromium": ("Cr", 24), "manganese": ("Mn", 25), "iron": ("Fe", 26),
            "cobalt": ("Co", 27), "nickel": ("Ni", 28), "copper": ("Cu", 29), "zinc": ("Zn", 30), "silver": ("Ag", 47),
            "tin": ("Sn", 50), "iodine": ("I", 53), "tungsten": ("W", 74), "platinum": ("Pt", 78), "gold": ("Au", 79),
            "mercury": ("Hg", 80), "lead": ("Pb", 82), "uranium": ("U", 92), "plutonium": ("Pu", 94)}
METALS = {k for k, (sym, n) in ELEMENTS.items() if n not in (1, 2, 6, 7, 8, 14, 15, 16, 53)}
# "lead" and "tin" are ordinary words too often; they pop only when the facts are about metals
AMBIGUOUS = {"lead", "tin", "mercury", "iron"}
ICONS = {"water": "💧", "ocean": "🌊", "sea": "🌊", "fire": "🔥", "sun": "☀️", "moon": "🌙", "star": "⭐", "stars": "⭐",
         "lightning": "⚡", "electricity": "⚡", "rain": "🌧️", "snow": "❄️", "ice": "🧊", "wind": "💨", "tree": "🌳",
         "trees": "🌳", "plant": "🌱", "plants": "🌱", "flower": "🌸", "earth": "🌍", "planet": "🪐", "rocket": "🚀",
         "money": "💰", "gold coins": "🪙", "time": "⏱️", "clock": "⏰", "eye": "👁️", "eyes": "👀", "dna": "🧬",
         "bone": "🦴", "bones": "🦴", "tooth": "🦷", "teeth": "🦷", "lungs": "🫁", "fish": "🐟", "shark": "🦈",
         "whale": "🐋", "crab": "🦀", "bird": "🐦", "egg": "🥚", "eggs": "🥚", "phone": "📱", "computer": "💻",
         "battery": "🔋", "magnet": "🧲", "microscope": "🔬", "virus": "🦠", "bacteria": "🦠", "salt": "🧂",
         "poison": "☠️", "venom": "☠️", "camouflage": "🦎", "ink": "🖋️", "volcano": "🌋", "mountain": "⛰️",
         "desert": "🏜️", "car": "🚗", "brain": "🧠", "heart": "❤️", "blood": "🩸", "muscle": "💪"}
NUMBERS = {"one": 1, "two": 2, "three": 3, "four": 4, "five": 5, "six": 6, "seven": 7, "eight": 8, "nine": 9,
           "ten": 10, "eleven": 11, "twelve": 12}


def norm(w):
    return re.sub(r"[^a-z0-9-]", "", str(w).lower())


def stem(w):
    return w[:-2] if w.endswith("es") and len(w) > 5 else (w[:-1] if w.endswith("s") and len(w) > 3 else w)


def matches(token, key):
    """'copper-based' matches copper; 'hearts' matches heart; 'Gills,' matches gill."""
    parts = [p for p in norm(token).split("-") if p] or [""]
    key = norm(key)
    return any(p == key or stem(p) == stem(key) for p in parts)


def load_anchors(art):
    """The drawing's named points: `export const anchors = {"heart": [540, 300], "brain": [[..], ..]}`."""
    if not art:
        return {}
    p = os.path.join(ROOT, "remotion", "src", "art", f"{art}.tsx")
    try:
        src = open(p, encoding="utf-8").read()
    except OSError:
        return {}
    m = re.search(r"export\s+const\s+anchors\s*(?::[^=]+)?=\s*(\{.*?\})\s*;", src, re.S)
    if not m:
        return {}
    body = re.sub(r"([{,]\s*)([A-Za-z_]\w*)\s*:", r'\1"\2":', m.group(1))
    body = re.sub(r",\s*([}\]])", r"\1", body)
    try:
        raw = json.loads(body)
    except json.JSONDecodeError:
        return {}
    out = {}
    for k, v in raw.items():
        pts = v if v and isinstance(v[0], list) else [v]
        if all(isinstance(q, list) and len(q) == 2 for q in pts):
            out[k] = [[float(q[0]), float(q[1])] for q in pts]
    return out


def timed_words(line):
    """Real word times, or an even spread over the line when the voice gave none."""
    if line.get("words"):
        return line["words"]
    ws = str(line.get("text", "")).split()
    span = (line["end"] - line["start"]) / max(1, len(ws))
    return [{"w": w, "start": line["start"] + i * span, "end": line["start"] + (i + 1) * span} for i, w in enumerate(ws)]


def validate_cues(scenes, fail):
    for i, s in enumerate(scenes, 1):
        cues = s.get("cues")
        if cues is None:
            continue
        if not isinstance(cues, list):
            fail(f"scene {i}: 'cues' must be a list")
        for c in cues:
            if not isinstance(c, dict) or c.get("do") not in KINDS:
                fail(f"scene {i}: each cue needs \"do\": one of {sorted(KINDS)}")
            if not any(matches(w, c.get("word", "")) for w in s["say"].split()):
                fail(f"scene {i}: cue word {c.get('word')!r} is not in this scene's 'say'")
            if c["do"] == "pop" and not (c.get("text") or c.get("icon")):
                fail(f"scene {i}: a pop cue needs \"text\" or \"icon\"")


def build(spec, scenes, vo, starts, total):
    """Every cue of the video, sorted, in global frames. starts[i] = scene i's first frame."""
    host = spec.get("host") or ""
    auto = spec.get("auto_cues", True)
    metal_talk = any(m in " ".join(spec.get("facts", [])).lower() for m in ("metal", "element", "ore", "alloy"))
    cues, seen, last_zoom = [], set(), -999
    for i, (s, line) in enumerate(zip(scenes, vo)):
        art = host or s.get("art") or ""
        anchors = load_anchors(art)
        end = starts[i + 1] if i + 1 < len(scenes) else total
        words = timed_words(line)
        frame_of = lambda w: max(starts[i], int(round(w["start"] * FPS)) - LEAD)
        mine, used = [], set()

        def add(kind, at, word_i, **kw):
            hold = int(KINDS[kind] * FPS) if kind != "count" else int((KINDS[kind] + 0.2 * len(kw.get("pts", []))) * FPS)
            c = {"kind": kind, "at": at, "end": min(end, at + hold), "sc": i, **{k: v for k, v in kw.items() if v not in (None, "")}}
            if art and "target" in c:
                c["host"] = bool(host)
            mine.append(c)
            used.add(word_i)

        for c in s.get("cues") or []:  # the writer's own cues first
            wi = next((k for k, w in enumerate(words) if matches(w["w"], c["word"])), None)
            if wi is None:
                continue
            tgt = c.get("target")
            if c["do"] == "zoom":
                seen.add(("zoom", tgt))
                last_zoom = frame_of(words[wi])
            add(c["do"], frame_of(words[wi]), wi, target=tgt, pts=anchors.get(tgt) if tgt else None,
                color=c.get("color"), text=c.get("text"), sub=c.get("sub"), icon=c.get("icon"), style=c.get("style"))
        if auto:
            icons_here = 0
            for k, w in enumerate(words):
                if k in used:
                    continue
                prev = norm(words[k - 1]["w"]) if k else ""
                at = frame_of(w)
                part = next((a for a in anchors if matches(w["w"], a)), None)
                if part and ("part", part, i) not in seen:
                    seen.add(("part", part, i))
                    n = NUMBERS.get(prev) or (int(prev) if prev.isdigit() else 0)
                    pts = anchors[part]
                    can_zoom = (("zoom", part) not in seen and at - last_zoom > 3 * FPS
                                and not any(c["kind"] == "zoom" for c in mine))
                    tight = max(q[0] for q in pts) - min(q[0] for q in pts) < 250  # all points stay in view zoomed in
                    can_zoom = can_zoom and tight
                    tight = max(q[0] for q in pts) - min(q[0] for q in pts) < 250  # all points stay in view zoomed in
                    if n > 1 and n == len(pts):
                        add("count", at, k, target=part, pts=pts)
                        if not (can_zoom and tight):
                            continue
                    elif not can_zoom:
                        add("pulse", at, k, target=part, pts=pts)
                        continue
                    seen.add(("zoom", part))
                    last_zoom = at
                    add("zoom", at, k, target=part, pts=pts)
                    continue
                el = next((e for e in ELEMENTS if matches(w["w"], e)), None)
                if el and (el not in AMBIGUOUS or metal_talk) and ("el", el) not in seen:
                    seen.add(("el", el))
                    sym, num = ELEMENTS[el]
                    add("pop", at, k, style="element", text=el.capitalize(), icon=sym,
                        n=num, sub="metal" if el in METALS else "element")
                    continue
                col = next((c for c in COLOURS if matches(w["w"], c)), None)
                if col and ("col", col, i) not in seen:
                    seen.add(("col", col, i))
                    add("flow", at, k, color=COLOURS[col], target="blood" if "blood" in anchors else None,
                        pts=anchors.get("blood"))
                    continue
                ico = next((x for x in ICONS if matches(w["w"], x)), None)
                if ico and ("ico", ico) not in seen and icons_here < 2 and not anchors:
                    seen.add(("ico", ico))
                    icons_here += 1
                    add("pop", at, k, style="icon", icon=ICONS[ico], text=ico.capitalize())
        cues += mine
    cues.sort(key=lambda c: c["at"])
    slots = []  # pops take the first free corner beside the drawing
    for c in cues:
        if c["kind"] != "pop":
            continue
        busy = {o["slot"] for o in slots if o["end"] > c["at"]}
        c["slot"] = next(k for k in range(8) if k not in busy) % 4
        slots.append(c)
    return cues


if __name__ == "__main__":
    assert matches("copper-based", "copper") and matches("Hearts,", "heart") and not matches("hearth", "heart")
    sp = {"facts": ["Octopus blood is blue because it uses copper."], "host": ""}
    sc = [{"type": "hook", "say": "Octopus blood is blue because it uses copper.",
           "cues": [{"word": "octopus", "do": "flash"}]}]
    vo = [{"text": sc[0]["say"], "start": 0.5, "end": 3.5}]
    cs = build(sp, sc, vo, [0], 120)
    kinds = [c["kind"] for c in cs]
    assert kinds == ["flash", "pop", "flow", "pop"], kinds
    assert cs[3]["icon"] == "Cu" and cs[3]["slot"] == 1 and cs[1]["icon"] == "🩸" and cs[0]["at"] == 13
    errs = []
    validate_cues([{"say": "a b c", "cues": [{"word": "zzz", "do": "zoom"}]}], errs.append)
    assert errs and "not in" in errs[0]
    print("ok")
