# Sound sources

The dice, clinks, bell, fanfare and countdown are synthesized in the browser (`games/viela/src/web/effects/synth.ts`) and have no files. Of the clips here, most are original, self-made synthesis for Vielä yhdet; the pours and the cheer were generated with ElevenLabs Sound Effects. No recordings, third-party samples or recognisable melodies were used.
The source and licence status for each clip is listed below.

| File | How it was made | Licence |
| --- | --- | --- |
| `pour-1.mp3` | Generated with ElevenLabs Sound Effects (`eleven_text_to_sound_v2`, 1.2 s, prompt influence 0.55, 2026-12-13), then made mono, trimmed and faded. Prompt: "Draft beer poured from a pub tap into a pint glass: a short gushing stream that rises in pitch as the glass fills, with a little foam fizz. Close, dry, isolated, no voice, no music." | ElevenLabs generation, used under the generating account's ElevenLabs terms |
| `pour-2.mp3` | Generated with ElevenLabs Sound Effects (`eleven_text_to_sound_v2`, 1.1 s, prompt influence 0.55, 2026-12-13), then made mono, trimmed and faded. Prompt: "A beer tap opens with a quick hiss, then foamy lager splashes into a glass and settles into fizzing bubbles. Clean isolated sound effect, no voice, no music." | ElevenLabs generation, used under the generating account's ElevenLabs terms |
| `taxi-1.mp3` | One fuller horn burst, a longer pause and a heavier latch impact. | Original project asset, self-made |
| `pass-out-1.mp3` | Sharp glass fracture and scattering grains, then a short synthetic groan and thump. | Original project asset, self-made |
| `pass-out-2.mp3` | Slower shard scatter followed by a higher, longer groan and a lower thump. | Original project asset, self-made |
| `cheer-1.mp3` | Generated with ElevenLabs Sound Effects (`eleven_text_to_sound_v2`, 2 s, prompt influence 0.55, 2026-12-13), then made mono, trimmed and faded. Prompt: "A few friends at a pub table start clapping and knocking on the wood, building into a short wordless cheer that fades away. Warm, no words, no music." | ElevenLabs generation, used under the generating account's ElevenLabs terms |
| `turn-1.mp3` | Single close counter-bell strike with a rounder tail. | Original project asset, self-made |
| `turn-2.mp3` | Single higher counter-bell strike with a brighter upper ring. | Original project asset, self-made |
| `bar-clink-1.mp3` | A distant two-glass toast, with softened rim strikes and short room reflections. | Original project asset, self-made |
| `bar-clink-2.mp3` | An uneven three-glass toast with a later, higher third contact. | Original project asset, self-made |
| `bar-clink-3.mp3` | One thick glass placed on wood, with a low tabletop thump and short glass ring. | Original project asset, self-made |
| `bar-can-1.mp3` | A quick tab crack and short pressure hiss, softened by room reflections. | Original project asset, self-made |
| `bar-can-2.mp3` | A two-stage tab pull and pop followed by a longer, grainier fizz. | Original project asset, self-made |
| `bar-pour-1.mp3` | A steady distant tap pour with rising bubbles and two small drip sounds. | Original project asset, self-made |
| `bar-pour-2.mp3` | A longer, more sputtering tap pour with a slower rise and a softer cutoff. | Original project asset, self-made |

Effects are mono 44.1 kHz MP3 at 96 kbps. The distant bar effects use the same format.
The game plays every effect take normalized to the same peak. The synthesized effects measure −16.80 to −15.82 LUFS and −2.59 to −1.06 dBTP; the generated pours and cheer measure −18.7 to −17.9 LUFS and −1.5 to −1.1 dBTP. Effects shorter than the 400 ms loudness window were measured with trailing silence. The distant bar effects are mastered near −30 LUFS, with softened high frequencies and short room reflections.
