// On-device AI for Meeting mode, in a background worker so the screen never freezes.
// Open-source models from Hugging Face, run by Transformers.js (Apache-2.0). Each model downloads once from
// huggingface.co, then the browser keeps it; the recording and the transcript never leave this device.
//   English        : onnx-community/whisper-base            (OpenAI Whisper, MIT)
//   Tagalog and English : onnx-community/whisper-large-v3-turbo (OpenAI Whisper, MIT) on a computer whose graphics chip can run it,
//                    else onnx-community/whisper-small       (OpenAI Whisper, Apache-2.0), which makes more mistakes
//   who spoke when : onnx-community/pyannote-segmentation-3.0 (pyannote, MIT)
// (A summary model was tried and left out: Qwen2.5-0.5B-Instruct looped or wandered off topic. See the README, Ideas for later.)
import { pipeline, AutoProcessor, AutoModelForAudioFrameClassification, Tensor, env } from "@huggingface/transformers";
import { toText } from "./speech.js";
// the speech engine's own files, from this site: the library would otherwise fetch the same files, and run their script, from a public CDN
// (they come with the library, so their version always matches it)
import fullJs from "onnxruntime-web/ort-wasm-simd-threaded.asyncify.mjs?url";
import fullWasm from "onnxruntime-web/ort-wasm-simd-threaded.asyncify.wasm?url";
import plainJs from "onnxruntime-web/ort-wasm-simd-threaded.mjs?url"; // the library asks for this one on Safari before 26
import plainWasm from "onnxruntime-web/ort-wasm-simd-threaded.wasm?url";

env.allowLocalModels = false;
{
  const engine = env.backends.onnx.wasm, here = (u) => new URL(u, self.location.href).href;
  engine.wasmPaths = /asyncify/.test(engine.wasmPaths?.mjs ?? "asyncify") ? { mjs: here(fullJs), wasm: here(fullWasm) } : { mjs: here(plainJs), wasm: here(plainWasm) };
}
const WHISPER = "onnx-community/whisper-base", PYANNOTE = "onnx-community/pyannote-segmentation-3.0";
const MIXED = "onnx-community/whisper-large-v3-turbo", MIXED_SMALL = "onnx-community/whisper-small";
let asr = null, segProc = null, seg = null;
const send = (m) => self.postMessage(m);
// download progress, added up across a model's files
function progressFor(task) {
  const files = {};
  return (p) => {
    if (p.status !== "progress" || !p.total) return;
    files[p.file] = [p.loaded, p.total];
    const v = Object.values(files);
    send({ type: "progress", task, loaded: v.reduce((a, x) => a + x[0], 0), total: v.reduce((a, x) => a + x[1], 0) });
  };
}

// Tagalog and English: the large model on the graphics chip (538 MB once), or the small one on the processor (237 MB once).
// A phone always gets the small one: the large one needs more memory than a phone's browser may use
let mixed = null, size = "";
async function mixedModel(phone) {
  if (mixed) return mixed;
  const cb = progressFor("speech");
  let chip = null; try { chip = phone ? null : await navigator.gpu?.requestAdapter(); } catch { /* no graphics chip to use */ }
  if (chip?.features.has("shader-f16")) {
    try {
      const m = await pipeline("automatic-speech-recognition", MIXED, { device: "webgpu", dtype: { encoder_model: "q4f16", decoder_model_merged: "q4f16" }, progress_callback: cb });
      size = "large"; return (mixed = m);
    } catch (e) { if (import.meta.env.DEV) console.warn("The large speech model can't run here, so the small one is used:", String(e?.message || e)); }
  }
  size = "small";
  return (mixed = await pipeline("automatic-speech-recognition", MIXED_SMALL, { device: "wasm", dtype: "q8", progress_callback: progressFor("speech") }));
}
// what is being said now, a few seconds at a time
async function live({ audio, id, at, phone }) {
  const asr = await mixedModel(phone);
  send({ type: "stage", task: "live", size });
  send({ type: "heard", id, at, chunks: await toText(asr, audio, { Tensor }) });
}

async function transcribe({ audio, speakers, lang, phone }) {
  if (lang === "mixed") {
    const asr = await mixedModel(phone);
    send({ type: "stage", task: "speech", size });
    const chunks = await toText(asr, audio, { Tensor, onPart: (done, all) => send({ type: "part", done, all }) });
    send({ type: "transcript", chunks, turns: speakers ? await voices(audio) : null });
    return;
  }
  // the 8-bit build on the processor: 73 MB instead of 197 MB for the graphics build, the same on laptops and phones
  asr ??= await pipeline("automatic-speech-recognition", WHISPER, { device: "wasm", dtype: "q8", progress_callback: progressFor("speech") });
  send({ type: "stage", task: "speech" });
  const out = await asr(audio, { return_timestamps: true, chunk_length_s: 30, stride_length_s: 5 });
  const turns = speakers ? await voices(audio) : null;
  send({ type: "transcript", chunks: out.chunks || [{ timestamp: [0, audio.length / 16000], text: out.text }], turns });
}
// who spoke when
async function voices(audio) {
  const cb = progressFor("speakers");
  segProc ??= await AutoProcessor.from_pretrained(PYANNOTE, { progress_callback: cb });
  seg ??= await AutoModelForAudioFrameClassification.from_pretrained(PYANNOTE, { device: "wasm", dtype: "fp32", progress_callback: cb });
  send({ type: "stage", task: "speakers" });
  const { logits } = await seg(await segProc(audio));
  const id2label = seg.config.id2label || {};
  return segProc.post_process_speaker_diarization(logits, audio.length)[0].map((t) => ({ start: t.start, end: t.end, label: String(id2label[t.id] ?? t.id) }));
}

// one at a time, in the order they were said
let turn = Promise.resolve();
self.onmessage = ({ data }) => {
  turn = turn.then(async () => {
    try {
      if (data.type === "transcribe") await transcribe(data);
      if (data.type === "live") await live(data);
      if (data.type === "ready") { await mixedModel(data.phone); send({ type: "ready", size }); }
    } catch (e) {
      send({ type: "error", task: data.type, id: data.id, message: String(e && e.message || e) });
    }
  });
};
