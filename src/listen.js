// The microphone, for Meeting mode's "Tagalog and English": what is said, handed over a few seconds at a time to be written on
// this device (src/ai-worker.js). Parts end at a pause, or between two words when there is none. When the model is still busy with the
// part before, the next one simply grows, so it never falls behind however fast people talk.
const RATE = 16000, LONGEST = 24 * RATE, SHORT = 3 * RATE; // Whisper hears 30 s at most
const TAP = `registerProcessor("tap",class extends AudioWorkletProcessor{process(i){const c=i[0][0];if(c)this.port.postMessage(c.slice(0));return true}})`;

// onPart(samples, startMs), busy(): is a part still being written. Throws what getUserMedia throws (NotAllowedError…).
export async function openMic({ onPart, busy }) {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
  let ctx, url;
  try {
    ctx = new AudioContext({ sampleRate: RATE });
    url = URL.createObjectURL(new Blob([TAP], { type: "text/javascript" }));
    await ctx.audioWorklet.addModule(url); if (ctx.state === "suspended") await ctx.resume();
  } catch (e) { stream.getTracks().forEach((t) => t.stop()); ctx?.close(); throw e; } finally { if (url) URL.revokeObjectURL(url); }
  let kept = [], size = 0, sent = 0, voiced = 0, quiet = 0, sum = 0, n = 0; const loudness = []; // the last 10 s, 24 ms at a time
  const drop = (to) => { while (kept.length && size - kept[0].length >= to) { size -= kept[0].length; sent += kept.shift().length; } };
  // hands over what was said, up to `back` samples ago; the rest begins the next part
  const hand = (back = 0) => {
    if (voiced < 0.25 * RATE) { drop(RATE / 2); voiced = 0; return; } // nobody spoke: keep only the last half second, where a first word may have begun
    const all = new Float32Array(size); let p = 0; for (const c of kept) { all.set(c, p); p += c.length; }
    const at = (sent / RATE) * 1000, end = size - back;
    onPart(all.slice(0, end), at);
    sent += end; kept = back ? [all.slice(end)] : []; size = back; voiced = back; quiet = 0;
  };
  const tap = new AudioWorkletNode(ctx, "tap", { numberOfOutputs: 0 });
  tap.port.onmessage = ({ data: c }) => {
    kept.push(c); size += c.length;
    for (let i = 0; i < c.length; i++) sum += c[i] * c[i];
    if ((n += c.length) < 384) return;
    const loud = Math.sqrt(sum / n), step = n; sum = 0; n = 0;
    loudness.push(loud); if (loudness.length > 417) loudness.shift();
    // talking is anything clearly above the quietest moment of the last 10 s, which is the room itself (a little above it, in a noisy one)
    const room = Math.min(...loudness), top = Math.max(...loudness);
    if (top > room * 1.8 && loud > Math.max(0.0001, Math.min(room * 3, room + (top - room) * 0.25))) { voiced += step; quiet = 0; } else quiet += step;
    if ((quiet >= 0.6 * RATE && size >= SHORT && !busy()) || (quiet >= 0.4 * RATE && size >= LONGEST * 0.75)) return hand();
    if (size < LONGEST) return;
    // no pause at all: cut at the quietest tenth of a second in the last 8, which is between two words
    let best = Infinity, back = 0;
    for (let i = loudness.length - 4; i >= Math.max(0, loudness.length - 333); i--) { const v = loudness[i] + loudness[i + 1] + loudness[i + 2] + loudness[i + 3]; if (v < best) { best = v; back = (loudness.length - i - 2) * 384; } }
    hand(back);
  };
  ctx.createMediaStreamSource(stream).connect(tap);
  return { stop() { tap.port.onmessage = null; hand(); stream.getTracks().forEach((t) => t.stop()); ctx.close(); } };
}
