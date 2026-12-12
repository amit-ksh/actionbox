# Burn The Chat demo video (~60 s)

Recorded in demo mode (seeded data, simulated actions, no API calls) with **Openscreen**; voiceover by **ElevenLabs**.
Lines live in `voiceover.json`; the walkthrough is `scripts/record-demo.mjs`; audio comes from `scripts/make-voiceover.mjs`.

## Shot list

| # | Scene | On screen | Voiceover |
|---|---|---|---|
| 1 | hook | Landing hero, scroll to "Same question. Answered as an interface.", tap **Burn the chat** | Ask an AI what needs you today, and you get a wall of text. Actionbox burns the chat. |
| 2 | inbox | **Try the demo**: inbox fills with Gmail, GitHub and Calendar items; cursor glides over the three sources | It reads Gmail, GitHub and Calendar through Composio, finds every to-do, and OpenUI turns each one into a live interface. |
| 3 | pr | PR card "refactor auth middleware": diff, checks, **Approve** → confirm → burns | A review request becomes a pull-request card. Diff, checks, approve. One tap, and it burns. |
| 4 | reply | "Re: Contract terms": AI draft, tap **friendly**, **Send reply** → confirm | An email comes with an AI draft in three tones. Pick friendly, tweak it, send. |
| 5 | conflict | "Conflict at 3:00 PM": timeline, pick the second slot, **Move 1:1 Sam** → confirm | Two meetings overlap? You see the clash and the free slots. Pick one, and the event moves. |
| 6 | ask | Ask bar: types "What's urgent today?" → generated answer screen (metrics, table, plan) | Need the big picture? Ask, and you get a generated screen, with counts, a table and a plan. Not a paragraph. |
| 7 | outro | Activity heatmap with today's actions (Approved PR, Sent reply, Moved event), then the end card | Every app. One inbox. Zero chat. Actionbox, built with OpenUI, Composio and AWS Amplify. |

## One command (no screen recorder)

`node scripts/make-voiceover.mjs`, then with the server running:
`node scripts/record-demo.mjs --video=video/out/actionbox-demo.mp4`.
It captures the page headless at 1440×900 (CDP screencast frames), encodes 30 fps H.264, and places each voiceover line
at the moment its scene starts, so a scene that runs long never pushes the audio out of sync.
The key can be `ELEVENLABS_API_KEY` or `ELEVENLABS_KEY` in `.env.local`.

## Steps (Openscreen)

1. **Voiceover** (once): put an ElevenLabs API key with *Text to Speech* access in `.env.local` as `ELEVENLABS_API_KEY`, then
   `node scripts/make-voiceover.mjs` → `video/vo/01-hook.mp3` … `07-outro.mp3`, `voiceover-full.mp3` and `timings.json`.
   Another voice: `--voice=<voice_id>` (default: Brian). Redo one line: `--only=pr`.
2. **Server**: `npm run build`, then `npx next start -p 3002`.
3. **Openscreen**: open it, choose *Window* (or a 1440×900 screen region) and get ready to record.
4. **Take**: `node scripts/record-demo.mjs` opens a clean Edge app window at 1440×900, counts down 5 s, then plays all
   seven scenes, each as long as its voiceover line. Start recording during the countdown, stop it when the terminal
   says "Take finished". Keep the real mouse outside the window: a drawn cursor shows every click.
   Options: `--dark` (dark theme), `--step` (press Enter before each scene), `--countdown=10`.
5. **Edit** in Openscreen: drop `video/vo/voiceover-full.mp3` at 0:00 (its scene starts match the take), trim the
   countdown, add zooms on the PR card, the tone chips and the Ask answer, export 1080p MP4.

## Optional: real-data clip (15–20 s)

Shows OpenUI rendering a card from your real inbox: sign in on preview, **Refresh**, open the interview invite,
let the card stream in. Record it separately and cut it in after scene 2. Don't press an outbound button on camera unless
you mean to send it: real mode really sends.

## AWS Amplify hackathon cut (~2:25, limit 3:00)

Lines in `aws/voiceover.json` (12 scenes). Same product walkthrough, plus the composer (Transcribe + Bedrock) and slides
built from the app's design tokens (`scripts/demo-slides.mjs`): architecture on Amplify Gen 3, safety by design, the Agent
Toolkit's aws-amplify skill (real lines from `docs/proof/` and the git log), phone screens, cost and links.

```
node scripts/make-voiceover.mjs --cut=aws
node scripts/record-demo.mjs --cut=aws --video=video/out/actionbox-aws-demo.mp4
```

Before submitting: switch classify/drafts to Bedrock (`AI_PROVIDER=bedrock`, decision D14), since the voiceover says Bedrock
does triage and drafts.
