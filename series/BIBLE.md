# Series bible — tech shorts (two channels)

Repo: `faceless-shorts`. Every episode is a short under `shorts/` (TSX track) or a
screen-recording short (see "Footage" below). Plan and queue live in `series/QUEUE.md`.

## Channels

| Channel | Language | Voice | Platforms |
|---|---|---|---|
| EN | English | one narrator voice (edge `en-US-GuyNeural` online, Piper `en_US-ryan-medium` offline) | YouTube Shorts, Instagram Reels |
| HI | Hinglish (Hindi with English tech terms in Latin script) | Hindi voice (edge `hi-IN-MadhurNeural` or Piper Hindi voice — to be tested) | YouTube Shorts, Instagram Reels |

Later: full-length YouTube videos (16:9) for complete setups, reusing the same series.

## Format (all episodes)

- 1080×1920, 30 fps, 35–45 s. Safe areas from `brand.md`.
- Beat grammar: HOOK (0–3 s, frame 0 already shows the result) → STEPS (2–4 beats) → PAYOFF → LOOP.
- No outro call-to-action. End on the payoff; the loop carries the viewer back.
- One idea per episode. If it needs two ideas, it's two episodes.

## Series

| Series | What | Example |
|---|---|---|
| **Shortcut of the Day** | one keyboard/mouse shortcut, shown as a key animation | Win+V clipboard history |
| **Fix It in 40s** | one common problem, cause, fix | "Wi-Fi connected but no internet" |
| **Mobile Walkthrough** | one phone setting or feature, step by step | a permission you didn't know existed |
| **PC Walkthrough** | one Windows setting or tool, step by step | Storage Sense |
| **GitHub in 40s** | one git/GitHub concept or command | `git reflog` (already short-4) |
| **AI in 40s** | one AI tool or technique, what it does, what it doesn't | a prompt pattern that works |
| **Review in 40s** | one product, verdict, who it's for | only after real testing |

## Rules

1. **Verify before scripting.** Every menu name, shortcut and step is checked on a real device or
   a current official source. Mark the date checked in `script.md`. UI changes between versions.
2. **Date-stamp fast-moving topics** (AI tools, phone OS settings, pricing). Put the version in the
   on-screen kicker, e.g. "Windows 11, 2026".
3. **Reviews:** only after using the product for real. State what was tested and what wasn't.
   No invented specs, prices or benchmarks.
4. **No sponsored or fabricated claims.** If a product is sponsored, say so on screen.
5. **Brand logos and screenshots:** use only what you're allowed to use; prefer generic
   illustrations of the UI when in doubt.
6. **Hindi channel:** English terms stay in English (Latin script): "Settings", "Wi-Fi", "Ctrl+V".
   Hindi explains; English names the thing on screen. Captions use the same word-timing system.

## Footage (screen recordings)

Walkthroughs and reviews need real footage. The TSX track alone draws only mockups. To embed a
recording: record with OBS (or the phone's screen recorder), trim, save under
`media/projects/<episode>/`, and place it in the composition with Remotion's `OffthreadVideo`.
Keep recordings at 1080×1920 where possible, or letterbox them.

## Production pipeline per episode

1. Script + beats (`shorts/<id>/script.md`, `beats.json`) — write in the episode's language.
2. Voice (`gen_voice.py --engine edge|piper`), per channel voice.
3. Composition (TSX), plus footage if any. Frame QA at phone scale.
4. Render, mux voice, SFX mix (`mix_sfx.py`).
5. Publish: Shorts and Reels get the same MP4; write captions and hashtags per platform.
6. Log in `series/QUEUE.md` (date published, platform, notes for the next episode).

## Open items

- Hindi font: add a Devanagari font (e.g. Noto Sans Devanagari) to `media/fonts/` before the first HI render.
- Hindi voice: pick edge `hi-IN` or a Piper Hindi model; test that English terms read correctly.
- Confirm Instagram Reels and YouTube Shorts length limits at upload time.
