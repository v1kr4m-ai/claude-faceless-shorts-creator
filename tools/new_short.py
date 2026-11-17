#!/usr/bin/env python3
"""
new_short.py — create a new short folder containing ONE file to edit: spec.json.

  python tools/new_short.py octopus            # next free number, e.g. short-14-octopus
  python tools/new_short.py octopus --n 20     # force the number

Creates shorts/short-N-<slug>/spec.json (copy of the Venus example). Replace it with your
own spec (see tools/build_spec.py docstring), then run tools/offline_make.py.
"""
import argparse
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PLACEHOLDER = (
    "{\n"
    '  "_todo": "PLACEHOLDER - overwrite this whole file with the spec for your topic (format in OLLAMA.md)",\n'
    '  "title": "",\n'
    '  "scenes": []\n'
    "}\n"
)


def next_n():
    nums = [int(m.group(1)) for d in os.listdir(os.path.join(ROOT, "shorts")) if (m := re.match(r"short-(\d+)", d))]
    shots = [int(m.group(1)) for d in os.listdir(os.path.join(ROOT, "remotion", "src", "shots"))
             if (m := re.match(r"short-(\d+)$", d))]
    return max(nums + shots + [0]) + 1


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("slug", help="one lowercase word for the topic, e.g. octopus")
    ap.add_argument("--n", type=int)
    a = ap.parse_args()
    slug = re.sub(r"[^a-z0-9]", "", a.slug.lower())
    if not slug:
        sys.exit("slug must contain letters or digits")
    n = a.n or next_n()
    d = os.path.join(ROOT, "shorts", f"short-{n}-{slug}")
    if os.path.exists(d):
        sys.exit(f"already exists: shorts/short-{n}-{slug}")
    os.makedirs(d)
    with open(os.path.join(d, "spec.json"), "w", encoding="utf-8") as f:
        f.write(PLACEHOLDER)
    rel = f"shorts/short-{n}-{slug}"
    print(f"""created {rel}/spec.json   (an empty PLACEHOLDER: the build will refuse it until you fill it in)

NEXT: overwrite {rel}/spec.json with your topic. Use the Write tool and write the WHOLE file.
That is the only file you edit. Then:
  python tools/build_spec.py {rel} --check
  python tools/offline_make.py {rel}""")


if __name__ == "__main__":
    main()
