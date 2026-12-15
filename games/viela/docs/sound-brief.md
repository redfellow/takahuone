# Vielä yhdet: sound brief for Codex

You are making the sound effects for **Vielä yhdet**, a Tampere pub-crawl dice game played in the browser over a video call. The tone matches [`visual-brief.md`](visual-brief.md): a warm, loud, slightly shabby Finnish pub. It should sound affectionate and funny, never glossy or casino-like.

The game code already loads these files and stays silent for any that are missing. Your job is the audio files only. Do not change code.

## Files

Put every file in `games/viela/public/audio/`. Where a name ends in `-1`, `-2` and so on, make a separate take for each: the game picks one at random and detunes it slightly, so takes should differ in rhythm or texture, not only pitch.

| Files | Plays when | Length | Notes |
| --- | --- | --- | --- |
| `pour-1.mp3`, `pour-2.mp3` | "Vielä yhdet!": another round is ordered | 0.8–1.2 s | Tap pouring into a glass with a little fizz |
| `taxi-1.mp3` | "Taksi!": the player banks and goes home | 1.0–1.5 s | A short, soft car horn, then a car door shutting; heard after most turns, so it plays at half volume |
| `pass-out-1.mp3`, `pass-out-2.mp3` | The player passes out | 1.2–1.8 s | A glass breaking, then a comic groan or slump; no words |
| `cheer-1.mp3` | A pub becomes someone's regular | 1.5–2.0 s | A small crowd cheering and banging the table |
| `turn-1.mp3`, `turn-2.mp3` | It becomes your turn | 0.3–0.6 s | A small counter "service" bell, one ding |
| `bar-clink-1.mp3` … `bar-clink-3.mp3` | Now and then during a match, at least 30 s apart | 0.5–1.2 s | Glasses clinking somewhere else in the bar: a toast of two or three glasses, or a glass set down on a table; heard from across the room |
| `bar-can-1.mp3`, `bar-can-2.mp3` | As above | 0.4–0.8 s | A can being opened across the room: the tab's crack and a short hiss |
| `bar-pour-1.mp3`, `bar-pour-2.mp3` | As above | 1.0–2.0 s | A bartender pouring a beer from the tap at the bar, farther away and duller than `pour-*` |

The dice rattle and landings, the clinks, the last-call bell, the fanfare and the lobby countdown are synthesized in the browser and need no files; they are tuned on the dev soundboard (`/games/viela/soundboard.html`).

The bar sounds replace the old `ambience.mp3` murmur, which can be deleted. No voices: players found the murmur sounded like someone talking on the call.

## Format

- MP3, mono, 44.1 kHz, about 96 kbps.
- Trim leading silence so that the sound starts within 10 ms of the file's start. Fade the tail out.
- Effects peak at −1 dBFS and sit around −16 LUFS so that they match each other. The `bar-*` sounds sit around −30 LUFS and sound distant: less high end and a little room.
- Keep the whole folder under about 450 KB.

## Sources and licences

- Make the sounds yourself (synthesis or recording), generate them with ElevenLabs Sound Effects (see Torakkapokeri's `docs/elevenlabs-sound-effects.md`), or use CC0 material only. Nothing under attribution, non-commercial or unknown licences.
- No recognisable music, brands, jingles or voices of real people.
- Record every file in `games/viela/public/audio/SOURCES.md`: the file name, how it was made or where it came from, and its licence.

## How to check your work

```sh
npm run dev
```

Start a match with two browser profiles. The header's sound toggle must be on, and you must have clicked the page once, because browsers block sound until then. Roll, choose, roll again, take a taxi and pass out. Each event should play its sound once, and the dice landings should sound like four separate dice.

Deliver into the working tree on the current branch. Do not commit, do not switch branches, and touch no files outside `games/viela/public/audio/`.
