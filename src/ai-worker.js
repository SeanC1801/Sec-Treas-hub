// On-device AI for Meeting mode, in a background worker so the screen never freezes.
// Open-source models from Hugging Face, run by Transformers.js (Apache-2.0). Each model downloads once from
// huggingface.co, then the browser keeps it; the recording and the transcript never leave this device.
//   speech to text : onnx-community/whisper-base            (OpenAI Whisper, MIT)
//   who spoke when : onnx-community/pyannote-segmentation-3.0 (pyannote, MIT)
// (A summary model was tried and left out: Qwen2.5-0.5B-Instruct looped or wandered off topic. See the README, Ideas for later.)
import { pipeline, AutoProcessor, AutoModelForAudioFrameClassification, env } from "@huggingface/transformers";

env.allowLocalModels = false;
const WHISPER = "onnx-community/whisper-base", PYANNOTE = "onnx-community/pyannote-segmentation-3.0";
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

async function transcribe({ audio, speakers }) {
  // the 8-bit build on the processor: 73 MB instead of 197 MB for the graphics build, the same on laptops and phones
  asr ??= await pipeline("automatic-speech-recognition", WHISPER, { device: "wasm", dtype: "q8", progress_callback: progressFor("speech") });
  send({ type: "stage", task: "speech" });
  const out = await asr(audio, { return_timestamps: true, chunk_length_s: 30, stride_length_s: 5 });
  let turns = null;
  if (speakers) {
    const cb = progressFor("speakers");
    segProc ??= await AutoProcessor.from_pretrained(PYANNOTE, { progress_callback: cb });
    seg ??= await AutoModelForAudioFrameClassification.from_pretrained(PYANNOTE, { device: "wasm", dtype: "fp32", progress_callback: cb });
    send({ type: "stage", task: "speakers" });
    const { logits } = await seg(await segProc(audio));
    const id2label = seg.config.id2label || {};
    turns = segProc.post_process_speaker_diarization(logits, audio.length)[0].map((t) => ({ start: t.start, end: t.end, label: String(id2label[t.id] ?? t.id) }));
  }
  send({ type: "transcript", chunks: out.chunks || [{ timestamp: [0, audio.length / 16000], text: out.text }], turns });
}

self.onmessage = async ({ data }) => {
  try {
    if (data.type === "transcribe") await transcribe(data);
  } catch (e) {
    send({ type: "error", task: data.type, message: String(e && e.message || e) });
  }
};
