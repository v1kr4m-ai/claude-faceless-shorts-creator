#!/usr/bin/env python3
"""
auto_make.py — topic (+ facts) in, finished video out. No AI tool-calling needed.

  python tools/auto_make.py "ssh tunneling" --facts "ssh -L forwards a local port to a remote host. ssh -R ..."
  python tools/auto_make.py "ssh tunneling" --facts-file facts.txt
  python tools/auto_make.py "ssh tunneling"            # model drafts facts, you confirm them (y/N)
  python tools/auto_make.py "ssh tunneling" --yes      # accept drafted facts without asking

How: the local Ollama model is asked for the spec as strict JSON (Ollama enforces the schema, so the
format cannot be wrong). THIS script creates the folder, saves spec.json, runs the checks, feeds any
error back to the model for a fix (up to 4 tries), then runs offline_make.py. "facts" in the spec is
always set by this script from YOUR facts; the model cannot change it.

Options: --model (default qwen2.5:7b; fits an 8 GB GPU)  --host (default: 127.0.0.1:11435, else 11434)
         --slug one-word-name   --check-only (stop before the build)
"""
import argparse
import json
import os
import re
import subprocess
import sys
import urllib.request

import difflib
import json as _json

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build_spec as bs  # noqa: E402  (icon names, mood list)

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MOODS = list(bs.moods()) or ["chill"]
ALLOWED = {  # fields kept per scene type (the schema forces every field to exist; junk is dropped)
    "hook": ["title", "sub", "color", "icon"],
    "number": ["value", "label", "unit", "kicker", "stamp", "color"],
    "compare": ["bars", "unit", "kicker", "stamp", "color"],
    "points": ["items", "kicker", "color"],
    "flow": ["items", "kicker", "color"],
    "ring": ["percent", "label", "kicker", "stamp", "color"],
    "statement": ["text", "kicker", "color"],
    "diagram": ["nodes", "links", "kicker", "color"],
    "terminal": ["lines", "label", "kicker", "color"],
    "cycle": ["nodes", "label", "kicker", "color"],
    "trend": ["series", "unit", "kicker", "color"],
    "steps": ["cards", "kicker", "color"],
}
OFFERED = [t for t in ALLOWED if t not in ("points", "flow")]  # the text-only scene types are not offered to the model
STR, NUM, STRS = {"type": "string"}, {"type": "number"}, {"type": "array", "items": {"type": "string"}}
INT = {"type": "integer"}
NODE = {"type": "object", "properties": {"icon": STR, "label": STR}, "required": ["icon", "label"]}
SCHEMA = {
    "type": "object",
    "properties": {
        "title": STR,
        "mood": {"type": "string", "enum": MOODS},
        "scenes": {"type": "array", "minItems": 3, "maxItems": 7, "items": {
            "type": "object",
            "properties": {
                "type": {"type": "string", "enum": OFFERED},
                "say": STR, "source": STR,
                "title": STRS, "sub": STR, "text": STRS, "items": STRS,
                "value": NUM, "percent": NUM, "label": STR, "unit": STR,
                "kicker": STR, "stamp": STR, "color": STR, "icon": STR,
                "nodes": {"type": "array", "items": NODE},
                "cards": {"type": "array", "items": NODE},
                "links": {"type": "array", "items": {"type": "object", "properties": {
                    "from": INT, "to": INT, "label": STR, "tunnel": {"type": "boolean"}}, "required": ["from", "to"]}},
                "lines": {"type": "array", "items": {"type": "object", "properties": {
                    "text": STR, "kind": {"type": "string", "enum": ["cmd", "out"]}}, "required": ["text", "kind"]}},
                "series": {"type": "array", "items": {"type": "object", "properties": {"label": STR, "value": NUM},
                                                      "required": ["label", "value"]}},
                "bars": {"type": "array", "items": {"type": "object", "properties": {"label": STR, "value": NUM},
                                                    "required": ["label", "value"]}},
            },
            "required": ["type", "say", "source"],
        }},
    },
    "required": ["title", "mood", "scenes"],
}


def schema_for(n):
    """One scene per fact. No 'say'/'source' here: the program fills them from the fact itself."""
    sc = json.loads(json.dumps(SCHEMA))
    items = sc["properties"]["scenes"]
    for k in ("say", "source"):
        items["items"]["properties"].pop(k, None)
    items["items"]["required"] = ["type"]
    items["minItems"] = items["maxItems"] = n
    return sc


def narrate(fact):
    """The narration for a scene is the fact itself (at most 30 words)."""
    w = fact.strip().split()
    t = " ".join(w[:30]).rstrip(",;:")
    return t if t[-1:] in ".!?" else t + "."


def die(msg):
    sys.exit(f"auto_make: {msg}")


def pick_host(h):
    for cand in ([h] if h else ["127.0.0.1:11435", "127.0.0.1:11434"]):
        try:
            urllib.request.urlopen(f"http://{cand}/api/version", timeout=3).read()
            return cand
        except Exception:
            continue
    die("no Ollama server answered on 11435 or 11434. Start Ollama (or use Start-OfflineVideo.cmd) first.")


GPU_LAYERS = [None, 8, 4, 0]  # on a CUDA out-of-memory crash retry with fewer layers on the GPU (slower, safer)


def chat(host, model, messages, schema=None):
    err = ""
    for layers in GPU_LAYERS:
        opts = {"temperature": 0.3}
        if layers is not None:
            opts["num_gpu"] = layers
            print(f"  retrying with {layers} layers on the GPU...")
        body = {"model": model, "messages": messages, "stream": False, "think": False, "options": opts}
        if schema:
            body["format"] = schema
        req = urllib.request.Request(f"http://{host}/api/chat", json.dumps(body).encode(),
                                     {"Content-Type": "application/json"})
        try:
            with urllib.request.urlopen(req, timeout=3600) as r:
                return json.load(r)["message"]["content"]
        except urllib.error.HTTPError as e:
            err = f"Ollama error {e.code}: {e.read().decode('utf-8', 'replace')[:300]}"
            if e.code != 500:
                break
    die(err + "\n(out of memory = close other programs, or pick a smaller --model)")


def format_rules():
    s = open(os.path.join(ROOT, "OLLAMA.md"), encoding="utf-8").read()
    return s[s.index("### Scene types"):] if "### Scene types" in s else ""


def example():
    """A worked example (a different topic) helps small models more than rules do."""
    p = os.path.join(ROOT, "tools", "example_spec.json")
    try:
        d = _json.load(open(p, encoding="utf-8"))
    except (OSError, ValueError):
        return ""
    d.pop("facts", None)
    for sc in d.get("scenes", []):
        sc.pop("say", None)
        sc.pop("source", None)
    return ("\n\nEXAMPLE OF THE EXPECTED OUTPUT for 4 facts about another topic (copy the shape, not the words; "
            "the program adds the narration):\n" + _json.dumps(d))


def draft_facts(host, model, topic):
    out = chat(host, model, [{"role": "user", "content":
        f"List 5 short, well-established, TRUE facts about: {topic}. One per line, a plain sentence each, "
        "no numbering, no extra text. Only include facts you are certain of."}])
    lines = [re.sub(r"^[\s\-*\d.)]+", "", l).strip() for l in out.splitlines()]
    return [l for l in lines if len(l.split()) >= 4][:6]


def shorten(say, limit=30):
    """Keep whole sentences while they fit in `limit` words (at least the first one)."""
    out, n = [], 0
    for s in re.split(r"(?<=[.!?])\s+", say.strip()):
        w = len(s.split())
        if out and n + w > limit:
            break
        out.append(s)
        n += w
    return " ".join(out)


def lines_of(words, n=3, size=3):
    """Cut a phrase into up to n short display lines of `size` words."""
    w = words.split()
    return [" ".join(w[i:i + size]) for i in range(0, min(len(w), n * size), size)]


def fix_icon(name, default="Circle"):
    """Make an icon name a real Lucide name: fix case and separators, else the closest match."""
    icons = bs.icon_names()
    if not icons:
        return str(name) or default
    n = str(name or "").strip()
    if n in icons:
        return n
    pascal = "".join(w.capitalize() for w in re.split(r"[\s_\-]+", n) if w)
    if pascal in icons:
        return pascal
    near = difflib.get_close_matches(pascal or n, sorted(icons), n=1, cutoff=0.6)
    return near[0] if near else default


def short_label(x, words=4):
    return " ".join(str(x).split()[:words])[:34]


def as_nodes(v, lo, hi):
    out = []
    for n in v or []:
        if isinstance(n, str):
            n = {"icon": "Circle", "label": n}
        if isinstance(n, dict) and str(n.get("label", "")).strip():
            out.append({"icon": fix_icon(n.get("icon")), "label": short_label(n["label"])})
    return out[:hi] if len(out) >= lo else []


def to_statement(keep):
    for k in ("nodes", "cards", "links", "lines", "series", "items", "bars", "label", "icon"):
        keep.pop(k, None)
    keep["type"] = "statement"
    keep["text"] = lines_of(keep["say"])
    return keep


def clean(scene, title=""):
    """Repair the usual small-model slips so the spec passes the checks."""
    t = scene.get("type")
    say = scene["say"].strip()
    say = ". ".join(l.strip(" .") for l in say.splitlines() if l.strip(" .")) + "." if "\n" in say else say
    keep = {"type": t, "say": shorten(say), "source": scene["source"].strip().replace("\n", " ")}
    for k in ALLOWED.get(t, []):
        v = scene.get(k)
        if v in (None, "", [], 0) and k not in ("value", "percent"):
            continue
        if k in ("value", "percent") and v is None:
            continue
        keep[k] = v
    if t in ("points", "flow"):
        items = [str(i) for i in keep.get("items", [])]
        if len(items) == 1 and "\n" in items[0]:  # a bullet list crammed into one string
            items = [l.strip(" -*•") for l in items[0].splitlines() if l.strip(" -*•")]
        items = items[:5]
        if len(items) < 2:  # a list of one is just a statement
            keep["type"] = "statement"
            keep["text"] = lines_of(items[0] if items else keep["say"])
            keep.pop("items", None)
        else:
            keep["items"] = items
    if t in ("diagram", "cycle"):
        nodes = as_nodes(keep.get("nodes"), 2 if t == "diagram" else 3, 5)
        if not nodes:
            return to_statement(keep)
        keep["nodes"] = nodes
        links = []
        for l in keep.get("links") or []:
            try:
                a, b = int(l["from"]), int(l["to"])
            except (KeyError, TypeError, ValueError):
                continue
            if 0 <= a < len(nodes) and 0 <= b < len(nodes) and a != b:
                links.append({"from": a, "to": b, **({"label": short_label(l["label"], 3)} if l.get("label") else {}),
                              **({"tunnel": True} if l.get("tunnel") else {})})
        keep.pop("links", None)
        if links and t == "diagram":
            keep["links"] = links
        if t == "cycle" and len(nodes) < 3:
            keep["type"] = "diagram"
    if t == "steps":
        cards = as_nodes(keep.get("cards"), 2, 4)
        if not cards:
            return to_statement(keep)
        keep["cards"] = cards
    if t == "terminal":
        lines = []
        for i, l in enumerate(keep.get("lines") or []):
            text = l if isinstance(l, str) else str((l or {}).get("text", ""))
            if text.strip():
                kind = (l.get("kind") if isinstance(l, dict) else None) or ("cmd" if i % 2 == 0 else "out")
                lines.append({"text": text.strip(), "kind": "cmd" if kind == "cmd" else "out"})
        if not lines:
            return to_statement(keep)
        keep["lines"] = lines[:6]
    if t == "trend":
        ser = [{"label": short_label(x.get("label", ""), 2), "value": x["value"]} for x in keep.get("series") or []
               if isinstance(x, dict) and isinstance(x.get("value"), (int, float))]
        if len(ser) < 3:
            return to_statement(keep)
        keep["series"] = ser[:7]
    if t == "hook":
        keep["icon"] = fix_icon(keep.get("icon"), "Sparkles")
    if keep["type"] == "statement":
        text = [l.strip() for x in keep.get("text", []) for l in str(x).splitlines() if l.strip()][:3]
        keep["text"] = text or lines_of(keep["say"])
    if keep["type"] == "hook" and not keep.get("title"):
        keep["title"] = lines_of(title or keep["say"], n=2, size=3)
    return keep


VISUAL = {"diagram", "terminal", "cycle", "steps", "trend", "ring", "number", "compare"}


def design_check(raw, scenes, facts=()):
    """Things a viewer would notice: plain text slides, repeated pictures, a commands read aloud, no hook icon."""
    msgs = []
    if raw and not str(raw[0].get("icon", "")).strip():
        msgs.append('Scene 1 (hook) needs an "icon": a Lucide name that fits the topic (for example Lock, Server, Terminal, Droplets).')
    for i, s in enumerate(scenes, 1):
        if s["type"] == "statement" and i != len(scenes):
            msgs.append(f"Scene {i} is a plain text slide that repeats the captions. Use a diagram, terminal, steps, cycle, "
                        "number, ring or trend instead (a statement is allowed only as the LAST scene).")
        if s["type"] == "terminal":
            ftext = " ".join(facts)
            bad = sorted({o for l in s.get("lines", []) if l.get("kind") == "cmd"
                          for o in re.findall(r"(?<![\w-])-{1,2}[A-Za-z][\w-]*", l["text"]) if o not in ftext})
            if bad:
                msgs.append(f"Scene {i}: the terminal uses options {bad} that are not in the facts. Use only commands and options from the facts.")
    used = {s["type"] for s in scenes[1:]} & VISUAL
    if len(scenes) >= 4 and len(used) < 3:
        msgs.append(f"Use at least 3 different visual scene types (you used {sorted(used) or 'none'}).")
    seen = {}
    for i, s in enumerate(scenes, 1):
        if s["type"] not in VISUAL:
            continue
        key = json.dumps({k: s.get(k) for k in ("type", "nodes", "lines", "cards", "series", "bars", "percent", "value")}, sort_keys=True)
        if key in seen:
            msgs.append(f"Scene {i} shows the same picture as scene {seen[key]}. Show something different "
                        "(different nodes, links or lines for the different idea).")
        seen.setdefault(key, i)
    return " ".join(msgs[:4])


MOOD_HELP = ("Moods: chill = calm tech, study, explainers; monsoon = rain, weather, water, nature; dreamy = soft science wonder; "
             "sad = quiet, serious; workout, josh = loud energy, sports; attitude = dark, bold, security; nostalgia = history, memories; "
             "devotional, sufi = faith, poetry; folk = villages, culture; love, shaadi = romance; party, retro_disco = fun; desh = national pride.")
HEAD_SCHEMA = {"type": "object", "properties": {"title": STRS, "mood": {"type": "string", "enum": MOODS}, "icon": STR},
               "required": ["title", "mood", "icon"]}
FILLER = {"this", "that", "with", "from", "have", "will", "your", "their", "there", "they", "them", "what", "when", "then",
          "than", "into", "also", "only", "just", "each", "more", "most", "some", "such", "very", "does", "been", "were"}


def scene_schema():
    sc = json.loads(json.dumps(SCHEMA))["properties"]["scenes"]["items"]
    for k in ("say", "source"):
        sc["properties"].pop(k, None)
    sc["properties"]["type"] = {"type": "string", "enum": [t for t in OFFERED if t != "hook"]}
    sc["required"] = ["type"]
    return sc


def screen_texts(c):
    """Every word shown on screen (not the typed commands: their options are checked separately)."""
    out = list(c.get("title", [])) + list(c.get("text", [])) + list(c.get("items", []))
    out += [c.get(k, "") for k in ("sub", "kicker", "label", "stamp")]
    out += [n.get("label", "") for n in c.get("nodes", []) + c.get("cards", [])]
    out += [b.get("label", "") for b in c.get("bars", [])] + [x.get("label", "") for x in c.get("series", [])]
    out += [l.get("label", "") for l in c.get("links", [])]
    out += [l["text"] for l in c.get("lines", []) if l.get("kind") == "out"]
    return " ".join(str(x) for x in out)


def scene_problem(c, facts, prev, last):
    """A specific, fixable complaint about ONE scene, or ''."""
    ftext = " ".join(facts)
    known = {bs.stem(w) for w in bs.words(ftext)}
    if c["type"] == "statement" and not last:
        return "a plain text slide repeats the captions. Use a diagram, terminal, steps, cycle, number, ring or trend (a statement only as the LAST scene)."
    if prev and c["type"] == prev[-1]["type"]:
        return f"the previous scene is already a {c['type']}. Show this fact with a different kind of picture."
    key = json.dumps({k: c.get(k) for k in ("type", "nodes", "lines", "cards", "series", "bars", "percent", "value")}, sort_keys=True)
    for q in prev:
        if json.dumps({k: q.get(k) for k in ("type", "nodes", "lines", "cards", "series", "bars", "percent", "value")}, sort_keys=True) == key:
            return "this shows the same picture as an earlier scene. Show something different."
    bad = sorted({w for w in bs.words(screen_texts(c)) if len(w) >= 4 and w not in FILLER and bs.stem(w) not in known and not w.isdigit()})
    if bad:
        return f"it shows words that are not in the facts: {bad}. Use only words from the facts for labels and text."
    if c["type"] == "terminal":
        bo = sorted({o for l in c.get("lines", []) if l.get("kind") == "cmd"
                     for o in re.findall(r"(?<![\w-])-{1,2}[A-Za-z][\w-]*", l["text"]) if o not in ftext})
        if bo:
            return f"the terminal uses options {bo} that are not in the facts. Use only commands and options from the facts."
    return ""


def generate(host, model, topic, facts):
    """One model call for the title screen, then one small call per remaining fact (7B models cope with that)."""
    rules = format_rules() + example()
    flist = "\n".join(f"{i}. {f}" for i, f in enumerate(facts, 1))
    head = _json.loads(chat(host, model, [{"role": "user", "content":
        f"Topic: {topic}\nFacts:\n{flist}\n\nGive the title screen of a short video about this: a title of 1-2 short lines "
        f"(at most 4 words each, using words from the topic or facts), the mood that fits, and a Lucide icon name that fits "
        f"the topic (for example Lock, Server, Terminal, Droplets, Cloud).\n{MOOD_HELP}"}], HEAD_SCHEMA))
    title = [short_label(t, 4) for t in head.get("title", []) if str(t).strip()][:2] or [topic.title()]
    mood = head.get("mood") if head.get("mood") in MOODS else "chill"
    first = {"type": "hook", "title": title, "icon": head.get("icon", ""), "say": narrate(facts[0]), "source": facts[0].strip().rstrip(".!? ")}
    scenes = [clean(first, topic)]
    print(f"  title {title}, mood {mood}, icon {scenes[0].get('icon')}")
    for i in range(1, len(facts)):
        fact, last = facts[i], i == len(facts) - 1
        base = (f"Topic: {topic}\nAll facts:\n{flist}\n\n{rules}\n\nNow choose the picture for fact {i + 1}: \"{fact}\"\n"
                f"Pictures already used: {[s['type'] for s in scenes[1:]] or 'none'}. Return ONLY this one scene as JSON "
                "(type and its fields). Do not write narration.")
        msgs = [{"role": "user", "content": base}]
        got = None
        for attempt in range(1, 4):
            raw = chat(host, model, msgs, scene_schema())
            try:
                sc = _json.loads(raw)
                sc["say"], sc["source"] = narrate(fact), fact.strip().rstrip(".!? ")
                c = clean(sc, topic)
            except (ValueError, KeyError, TypeError) as e:
                msgs += [{"role": "assistant", "content": raw}, {"role": "user", "content": f"Not usable ({e}). Return the scene again."}]
                continue
            problem = scene_problem(c, facts, scenes[1:], last)
            if not problem:
                got = c
                break
            print(f"  scene {i + 1}, try {attempt}: {problem}")
            msgs += [{"role": "assistant", "content": raw}, {"role": "user", "content": f"Not good: {problem}\nReturn the scene again, fixed."}]
        if not got:  # safe fallback: only the fact's own words, as big text
            print(f"  scene {i + 1}: using plain words from the fact")
            got = {"type": "statement", "say": narrate(fact), "source": fact.strip().rstrip(".!? "), "text": lines_of(fact, n=3, size=3)}
        scenes.append(got)
    return {"title": " ".join(title), "mood": mood, "facts": facts, "scenes": scenes}



def run(cmd):
    return subprocess.run(cmd, cwd=ROOT, capture_output=True, text=True, encoding="utf-8", errors="replace")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("topic")
    ap.add_argument("--facts", help="the facts, as plain sentences")
    ap.add_argument("--facts-file")
    ap.add_argument("--yes", action="store_true", help="accept model-drafted facts without asking")
    ap.add_argument("--model", default=os.environ.get("AUTO_MAKE_MODEL", "qwen2.5:7b"))
    ap.add_argument("--host")
    ap.add_argument("--slug")
    ap.add_argument("--check-only", action="store_true")
    a = ap.parse_args()

    host = pick_host(a.host)
    print(f"Ollama at {host}, model {a.model}")

    text = a.facts or (open(a.facts_file, encoding="utf-8").read() if a.facts_file else "")
    if text.strip():
        facts = [f.strip() for f in re.split(r"(?<=[.!?])\s+|\n+", text) if len(f.split()) >= 3]
    else:
        print("No facts given: asking the model to draft some...")
        facts = draft_facts(host, a.model, a.topic)
        print("\nDrafted facts (the video may use ONLY these):")
        for f in facts:
            print("  -", f)
        if not a.yes:
            if not sys.stdin.isatty():
                die("re-run with --yes to accept these facts, or pass your own with --facts.")
            if input("\nAre these all true and OK to use? [y/N] ").strip().lower() != "y":
                die("stopped. Edit the facts and pass them with --facts \"...\".")
    if len(facts) < 3:
        die("need at least 3 facts (one per scene). Give more with --facts, or leave it out and let the model draft them.")
    if len(facts) > 7:
        print(f"note: using the first 7 of {len(facts)} facts (one scene each).")
        facts = facts[:7]

    skip = {"make", "short", "video", "about", "using", "with", "that", "linux", "commands", "command", "create", "how"}
    words = [w for w in re.findall(r"[a-z]{4,}", a.topic.lower()) if w not in skip]
    r = run([sys.executable, "tools/new_short.py", a.slug or (words[0] if words else "short")])
    m = re.search(r"created (\S+)/spec\.json", r.stdout)
    if not m:
        die(f"could not create the short folder:\n{r.stdout}{r.stderr}")
    short = m.group(1)
    spec_path = os.path.join(ROOT, short, "spec.json")

    print("Designing the scenes (one model call per fact)...")
    spec = generate(host, a.model, a.topic, facts)
    with open(spec_path, "w", encoding="utf-8") as f:
        json.dump(spec, f, indent=2, ensure_ascii=False)
    r = run([sys.executable, "tools/build_spec.py", short, "--check"])
    out = (r.stdout + r.stderr).strip()
    print(out)
    if r.returncode != 0:
        die(f"the generated spec failed the check (see above). It is saved at {short}/spec.json")

    print(f"\nSpec OK: {short}/spec.json")
    for s in spec["scenes"]:
        print(f"  [{s['type']}] {s['say']}")
    if a.check_only:
        return
    print("\nBuilding the video (voice, frames, render)...")
    sys.exit(subprocess.run([sys.executable, "tools/offline_make.py", short], cwd=ROOT).returncode)


if __name__ == "__main__":
    main()
