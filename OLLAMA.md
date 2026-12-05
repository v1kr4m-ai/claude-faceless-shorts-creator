# OLLAMA.md — make a video offline (local model rules)

You make a short video by writing ONE small file: `spec.json`. Code does the rest
(voice, captions, animation, render). Follow these steps exactly. Run commands from the
`faceless-shorts` folder.

## HARD RULES

1. The ONLY file you create or edit is `shorts/short-N-<slug>/spec.json`.
2. NEVER open, edit or rewrite: `beats.json`, any `*.gen.ts`, any `.tsx`, anything in
   `tools/` or `remotion/`. They are generated or finished. If you think they are wrong,
   tell the user instead of changing them.
3. Write `spec.json` with the **Write tool, the whole file at once**. Never use Edit on it.
4. Use ONLY facts the user gave you. Copy them into `facts` in spec.json. If the user gave only a
   topic and no facts, STOP and ask them for the facts. Never add your own facts, numbers or
   explanations. You have no internet.
5. Do not run any command not listed here.

## STEPS

1. Create the folder:
   ```
   python tools/new_short.py <oneword>
   ```
   It prints the path, e.g. `shorts/short-17-honey/spec.json`. Use that exact path.
   The new spec.json is an EMPTY PLACEHOLDER. The build refuses it until you do step 2.
2. Write the whole `spec.json` for the user's topic (format below). This step is required:
   the video shows exactly what is in spec.json, nothing else.
3. Check it:
   ```
   python tools/build_spec.py shorts/short-17-honey --check
   ```
   If it prints `SPEC ERROR: ...`, fix that one thing, Write the whole file again, re-check.
4. Build the video (takes a few minutes):
   ```
   python tools/offline_make.py shorts/short-17-honey
   ```
5. Tell the user the final path printed after `DONE ->`. Stop.

If step 4 fails: read the last error lines. If it mentions `spec`, fix spec.json (step 2).
Otherwise show the error to the user and stop. Do not try to fix code.

## spec.json FORMAT

```json
{
  "title": "A Day on Venus",
  "facts": ["Venus takes 243 Earth days to spin once.", "Venus takes 225 Earth days to orbit the Sun."],
  "scenes": [
    {"type": "hook", "title": ["A day on Venus", "> its year"],
     "source": "Venus takes 243 Earth days to spin once",
     "say": "A day on Venus is longer than its year."},
    {"type": "number", "kicker": "1 spin", "value": 243, "label": "Earth days",
     "source": "Venus takes 243 Earth days to spin once",
     "say": "Venus spins so slowly that one turn takes two hundred forty-three Earth days."},
    {"type": "compare", "bars": [{"label": "1 DAY", "value": 243}, {"label": "1 YEAR", "value": 225}],
     "unit": "days", "stamp": "DAY > YEAR",
     "source": "243 Earth days to spin once",
     "say": "So on Venus, your birthday comes before tomorrow."}
  ]
}
```

- `facts` = the facts the USER gave, copied word for word. Nothing else goes in `facts`.
- Every scene needs `source` = a phrase of 3+ words copied word for word from `facts`. The scene
  may only say what that source supports. The build rejects scenes whose words are not in `facts`.
- 3 to 8 scenes. Scene 1 MUST be `hook`. Each scene needs `say` = what the narrator says
  (one or two short sentences, 3 to 32 words). A scene lasts as long as its `say`.
- Write numbers in `say` as words ("two hundred forty-three"), not digits.
- Short on-screen text: 1 to 4 words per line.
- Last scene = the surprising payoff. No "subscribe", no "comment", no questions to the viewer.

### Scene types (fields marked * are required)

| type | fields | looks like |
|---|---|---|
| `hook` | `title`* list of 1-2 short lines, `sub` | big title + glowing ball |
| `number` | `value`* number, `label`*, `unit` ("%", "x"), `kicker`, `stamp` | big counting number |
| `compare` | `bars`* 2-4 of `{"label": "...", "value": number}`, `unit`, `kicker`, `stamp` | growing bars |
| `points` | `items`* 2-5 short texts, `kicker` | numbered list appearing one by one |
| `flow` | `items`* 2-5 short texts, `kicker` | boxes joined by arrows (steps, cause and effect) |
| `ring` | `percent`* 0-100, `label`*, `kicker`, `stamp` | filling circle |
| `statement` | `text`* list of 1-3 short lines, `kicker` | big bold words |

Any scene can have `"color": "#4db8a8"` (hex). Any scene can have `"art": "<name>"` (an animated drawing from remotion/src/art/<name>.tsx; only names that exist) and `"art_pos"`: top, center or bottom. `kicker` = small label at the top.
Top level `"host": "<name>"` keeps one drawing (a character such as an animal) on screen for the whole video, under the
scene graphics; it acts out the narration.

### Visuals synced to the narration (`cues`)

Any scene can have `"cues"`: visuals that fire on the exact frame a word of its `say` is spoken.
`{"word": "<a word from this scene's say>", "do": "<kind>", ...}` kinds:
`zoom` + `target` (camera pushes into that part of the drawing), `pulse` + `target` (rings ripple from it),
`count` + `target` (numbered badges pop onto each of its points), `flow` + `color` (a colour flows through the drawing),
`pop` + `text`, optional `sub`, `icon` (emoji) and `style` tag/icon/element (a card pops up beside the drawing),
`shake` (impact), `flash` (a reveal). `target` = a part the drawing names (heart, brain, arm, ...).
Many cues are added automatically (a named part -> zoom/pulse/count, a colour word -> flow, a metal -> element
tile, a common thing -> picture), so only add the ones that make a moment better: a name tag for a hard word,
a picture for a thing, a flash on the payoff word. Cue text must only repeat what the facts say.
`stamp` = a big word that pops near the bottom ("" or leave out for none).

### Picking scene types

- Surprising claim → `hook` first.
- A quantity → `number`. Two or more quantities to compare → `compare`.
- A share or percentage → `ring`.
- A list of facts → `points`. A process or chain of causes → `flow`.
- The punchline in a few words → `statement`.
