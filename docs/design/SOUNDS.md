# Sounds: source and license

The hub has four sounds. None is a file: each is generated in the browser by `src/feel.js` with the Web Audio API (filtered noise, a falling sine and soft triangle knocks), written for this project. Nothing was recorded, sampled or taken from another app or library.

| Sound | Length | When it plays | What you see with it |
|---|---|---|---|
| ink | 0.09 s | A budget line is added (Enter) | The line settles from pencil to ink |
| send | 0.26 s | A document is sent | The paper lifts and the status reads "Sent" |
| approve | 0.30 s | The first look at an approved document | The APPROVED stamp strikes the paper and the sheet dips (v4: a filtered noise burst and a tone falling from 90 to 70 Hz) |
| open | 0.40 s | Right after choosing "Turn sound on" on the sign-in screen | The sound choice changes to "Sound is on" |
| error | 0.26 s | Sending is blocked (a line has no amount) | The banner saying what is missing |

- License: the same as the rest of this repository's code. The sounds are original, so no third-party license applies.
- Off by default. Profile → Sound and motion turns them on and sets the volume (default 0.3).
- Nothing plays before the person has touched the page, while sound is off, or while the tab is hidden.
