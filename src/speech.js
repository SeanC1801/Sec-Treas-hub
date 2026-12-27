// Turning a recording into text when people mix Tagalog and English (Taglish).
// Whisper writes in ONE language at a time, and takes English when nobody says which: Tagalog then comes out as English
// that was never said. So the recording is cut at its pauses, and each part is written in the language heard in it.
// No screen and no browser here, so the same code runs in the worker (src/ai-worker.js) and in a test.
const RATE = 16000, FRAME = 320; // 16 kHz sound, looked at 20 ms at a time
const LONGEST = 24 * RATE, ENOUGH = 10 * RATE, PAUSE = 20; // Whisper hears 30 s at most; a cut needs 10 s behind it and 0.4 s of quiet

// the smallest value within w places of each one
function around(a, w) {
  const out = new Float32Array(a.length), q = []; let head = 0;
  for (let r = 0; r < a.length + w; r++) {
    if (r < a.length) { while (q.length > head && a[q[q.length - 1]] >= a[r]) q.pop(); q.push(r); }
    const at = r - w; if (at < 0) continue;
    while (q[head] < at - w) head++;
    out[at] = a[q[head]];
  }
  return out;
}

// [start, end] in samples for each part that has a voice in it
export function parts(audio) {
  const n = Math.floor(audio.length / FRAME); if (!n) return audio.length ? [[0, audio.length]] : [];
  const loud = new Float32Array(n);
  for (let i = 0; i < n; i++) { let s = 0; for (let j = i * FRAME; j < (i + 1) * FRAME; j++) s += audio[j] * audio[j]; loud[i] = Math.sqrt(s / FRAME); }
  // quiet is judged against the room noise around that moment (the quietest of the 10 s about it), so a soft voice
  // between two loud ones, or far from the microphone, is never skipped
  const calm = loud.map((_, i) => (loud[Math.max(0, i - 1)] + loud[i] + loud[Math.min(n - 1, i + 1)]) / 3), floor = around(calm, 250);
  const sorted = Float32Array.from(loud).sort(), voice = sorted[Math.floor(n * 0.9)];
  if (voice < 0.0001 || voice < sorted[Math.floor(n * 0.05)] * 1.4) return []; // the same quiet hiss from start to end: nobody is speaking
  // in a noisy room a voice may rise only a little above it; where nothing rises at all, nobody is speaking
  const top = around(calm.map((v) => -v), 250);
  const line = floor.map((f, i) => (-top[i] < f * 1.6 ? Infinity : Math.max(0.0001, Math.min(f * 2.5, f + (-top[i] - f) * 0.25))));
  const out = []; let from = -1, quiet = 0, last = 0;
  const cut = (a, b) => { if (b - a >= 10) out.push([Math.max(0, (a - 12) * FRAME), Math.min(audio.length, (b + 12) * FRAME)]); };
  for (let i = 0; i < n; i++) {
    if (loud[i] > line[i]) { if (from < 0) from = i; last = i; quiet = 0; } else quiet++;
    if (from < 0) continue;
    const len = (i - from) * FRAME;
    if (quiet >= 100 || (quiet >= PAUSE && len >= ENOUGH)) { cut(from, last + 1); from = -1; continue; }
    if (len >= LONGEST) { // no pause for 24 s: cut at the quietest moment of the last 8
      let at = i; for (let k = i - 400; k <= i; k++) if (loud[k] < loud[at]) at = k;
      cut(from, at); from = at; last = Math.max(last, at);
    }
  }
  if (from >= 0) cut(from, last + 1);
  return out;
}

// which of the two is being spoken: one step of the same model, comparing only its Tagalog and English answers
export async function heard(asr, audio, Tensor) {
  const ids = asr.model.generation_config.lang_to_id, start = asr.model.generation_config.decoder_start_token_id ?? asr.model.config.decoder_start_token_id;
  const { input_features } = await asr.processor(audio);
  // what was heard is kept, so writing it down doesn't listen a second time (that is most of the work)
  const { encoder_outputs } = await asr.model._prepare_encoder_decoder_kwargs_for_generation({ inputs_tensor: input_features, model_inputs: { input_features }, model_input_name: "input_features", generation_config: { guidance_scale: null } });
  const { logits } = await asr.model({ encoder_outputs, decoder_input_ids: new Tensor("int64", [BigInt(start)], [1, 1]) });
  const d = logits.data, tl = Number(d[ids["<|tl|>"]]), en = Number(d[ids["<|en|>"]]);
  return { english: 1 / (1 + Math.exp(tl - en)), encoder_outputs }; // how sure it is English, 0 to 1
}
// a mixed sentence belongs to Tagalog, which keeps its English words; English only when it is clearly English
const ENGLISH_FROM = 0.6;

// Whisper sometimes gets stuck and repeats itself: the same words three times or more in a row are kept once
export const unstick = (t) => String(t || "").replace(/(\b[^.?!]{2,60}?[\s,.]+)(?:\1){2,}/giu, "$1").trim();

// lang: "auto" (Tagalog and English), "tagalog" or "english". onPart(done, all) after each part.
export async function toText(asr, audio, { lang = "auto", Tensor, onPart } = {}) {
  const list = parts(audio), chunks = [];
  for (let i = 0; i < list.length; i++) {
    const [a, b] = list[i], piece = audio.slice(a, b), t0 = a / RATE, t1 = b / RATE;
    const h = lang === "auto" ? await heard(asr, piece, Tensor) : null, language = !h ? lang : h.english >= ENGLISH_FROM ? "english" : "tagalog";
    const how = { ...(h && { encoder_outputs: h.encoder_outputs }), language, task: "transcribe", max_new_tokens: Math.min(440, 40 + Math.ceil((t1 - t0) * 14)) };
    let got;
    try { got = (await asr(piece, { ...how, return_timestamps: true })).chunks; } catch { got = null; }
    if (!got || !got.length) { const { text } = await asr(piece, how); got = [{ timestamp: [0, t1 - t0], text }]; }
    for (const c of got) {
      const [s, e] = c.timestamp || [], text = unstick(c.text); if (!text) continue;
      chunks.push({ timestamp: [t0 + Math.min(s ?? 0, t1 - t0), Math.min(t1, t0 + (e ?? t1 - t0))], text, lang: language });
    }
    // Whisper may stop where the language changes: if someone is still speaking after its last word, that is a part of its own
    const end = got.at(-1)?.timestamp?.[1];
    if (end >= 1 && t1 - t0 - end > 2.5) {
      const from = a + Math.round(end * RATE), rest = parts(audio.slice(from, b)).filter(([x, y]) => y - x > RATE).map(([x, y]) => [from + x, from + y]);
      list.splice(i + 1, 0, ...rest);
    }
    onPart && onPart(i + 1, list.length);
  }
  return chunks;
}
