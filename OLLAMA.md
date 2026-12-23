# OLLAMA.md — make a video offline (local model rules)

The user asks for a video in plain words. You make it with ONE command. A script does everything
else: it finds the facts, writes the scenes, makes the voice and captions, and renders the video.

## WHAT YOU DO

1. Work out the topic from the user's request: a short phrase of 2 to 5 words
   ("ssh tunneling", "why the moon has phases"). Not the whole sentence.
2. Run exactly this, from the `faceless-shorts` folder (set the Bash timeout to 600000):
   ```
   python tools/auto_make.py "<topic>" --yes
   ```
   - If the user gave their own facts, add them: `--facts "Fact one. Fact two."`
   - It takes a few minutes. Wait for it to finish. Do not run it twice.
3. When it finishes, read its output and tell the user:
   - the video path printed after `DONE ->`
   - the facts it used (the lines after "Drafted facts")
   - that the facts came from the model's own memory (no internet), so they should check them.
4. Stop. Do not start extra work.

## HARD RULES

1. Do NOT write or edit any file yourself. The script does that.
2. Do NOT open or change anything in `tools/`, `remotion/`, `beats.json`, `spec.json` or `*.gen.ts`.
3. Do NOT use `echo`, `cat >`, heredocs or redirects. Do NOT run any other command.
4. If the script prints an error, show the last lines to the user and stop. Do not try to fix code.
   Common errors: "out of memory" (ask the user to close other programs and try again).
5. If the user wants a change ("make it shorter", "remove the third fact"), run the command
   again with their wording in `--facts`, or tell them the new video will be a separate file.

## If the user wants to edit an existing video

Edit its `spec.json` (format below) and run `python tools/offline_make.py shorts/short-N-<name>`.
Write the whole file at once with the Write tool, double quotes only.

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
| `diagram` | `nodes`* 2-5 of `{"icon": "Server", "label": "SSH server"}`, `links` list of `{"from": 0, "to": 1, "label": "tunnel", "tunnel": true}` (node numbers, 0 = first), `kicker` | icons joined by links with data packets travelling; `tunnel` = glowing pipe |
| `terminal` | `lines`* 1-6 of `{"text": "ssh -D 1080 me@host", "kind": "cmd"}` (kind `cmd` is typed, `out` is the output), `label` (window title), `kicker` | a terminal typing commands |
| `cycle` | `nodes`* 3-5 of `{"icon", "label"}`, `label` (centre words), `kicker` | stages in a loop with a light running round |
| `trend` | `series`* 3-7 of `{"label": "2020", "value": 12}`, `unit`, `kicker` | a line that draws itself over labelled points |
| `steps` | `cards`* 2-4 of `{"icon": "Lock", "label": "Encrypt"}`, `kicker` | icon cards in order, joined by a moving light |

`hook` can also have `"icon": "Cable"` (a big icon in the title medallion).
Icons are Lucide icon names (PascalCase), e.g. Laptop, Server, Database, Cloud, Lock, Key, Globe, Shield, Wifi, Terminal,
Droplets, CloudRain, Sun, Zap, Flame, Leaf, Heart, Brain, Atom, Rocket, Clock, Coins, Truck, Factory, Book, Cpu, Network.
Wrong icon names are rejected with a suggestion.

### Look: `"mood"` (top level, from the style library)

Pick ONE mood for the whole video; it sets the colours, font, background, drifting particles and how words arrive:
`chill` calm tech, study, explainers · `monsoon` rain, weather, nature · `dreamy` soft, science wonder · `sad` quiet, serious, loss ·
`workout` hard, loud, achievement · `josh` energy, pride, sports · `attitude` dark, bold, security, villains ·
`nostalgia` history, memories · `devotional` and `sufi` faith, poetry · `folk` villages, culture · `love` and `shaadi` romance ·
`party` and `retro_disco` fun, pop · `desh` national pride.
Tech, networks, coding, science explainers: use `chill` (or `attitude` for security/danger, `monsoon` for weather and water).

### Make it VISUAL (important)

- The viewer hears the narration and reads the captions, so the screen must show something DIFFERENT: icons,
  diagrams, typed commands, a moving chart. Do not repeat the narration as big text.
- On-screen words are labels of 1 to 3 words. Never a full sentence.
- Use at least 3 different visual types (`diagram`, `terminal`, `cycle`, `steps`, `trend`, `ring`, `number`, `compare`).
  Use `statement` at most once, for the payoff.
- Show a process or a connection as a `diagram` or `steps`. A repeating process is a `cycle`. Commands are a `terminal`.
  A change over time is a `trend`. A share is a `ring`.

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
- A process, connection or chain of causes → `diagram` (or `steps`). A loop → `cycle`. Commands → `terminal`.
- A change over time → `trend`. (`points` and `flow` are the old text-only versions: avoid them.)
- The punchline in a few words → `statement`.
