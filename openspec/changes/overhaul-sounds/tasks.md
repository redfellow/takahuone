# Tasks

## 1. Synthesis and soundboard

- [x] 1.1 Synthesize every table sound from parameters, with a per-sound choice between synthesis and recorded takes
- [x] 1.2 Add the dev-only soundboard that generates variants and keeps the chosen one in `sound-config.json`
- [x] 1.3 Pick the rattle, landing, clink, bell, fanfare and start on the soundboard

## 2. Countdown

- [x] 2.1 Knock on each countdown second and ring the start when the game begins

## 3. Remaining sounds

- [x] 3.1 Replace the pour, taxi and cheer with better takes (generated recordings) and choose them on the soundboard
- [x] 3.2 Play recorded effect takes normalized by peak level, as Torakkapokeri does
- [ ] 3.3 Remove recorded takes the game no longer uses, and update `SOURCES.md`, `docs/sound-brief.md` and the audio unit tests to match
- [ ] 3.4 Run `npm run check` and the e2e feel spec, then sync the delta specs and archive this change
