// MyMemory: açar tələb etmir, amma gündəlik limiti var və sorğu 500 simvolu keçə bilməz.
import { AUTO } from "../languages.js";

const URL_BASE = "https://api.mymemory.translated.net/get";
const MAX_BYTES = 480;

const byteLength = (text) => new TextEncoder().encode(text).length;

function segments(text, granularity) {
  return Array.from(new Intl.Segmenter(undefined, { granularity }).segment(text), (s) => s.segment);
}

// Mətni cümlələrə, uzun cümləni sözlərə, uzun sözü simvollara bölüb limitə sığan hissələr yığır.
function split(text, levels = ["sentence", "word", "grapheme"]) {
  if (byteLength(text) <= MAX_BYTES || levels.length === 0) return [text];
  const [level, ...rest] = levels;
  const chunks = [];
  let current = "";
  for (const segment of segments(text, level)) {
    if (byteLength(current + segment) <= MAX_BYTES) {
      current += segment;
      continue;
    }
    if (current) chunks.push(current);
    const parts = split(segment, rest);
    current = parts.pop();
    chunks.push(...parts);
  }
  if (current) chunks.push(current);
  return chunks;
}

async function request(text, source, target) {
  const params = new URLSearchParams({ q: text, langpair: `${source}|${target}` });
  const response = await fetch(`${URL_BASE}?${params}`);
  if (!response.ok) throw new Error(`MyMemory xəta qaytardı (${response.status}).`);

  const data = await response.json();
  // Xəta zamanı da HTTP 200 gələ bilər, əsl status cavabın içindədir.
  if (Number(data.responseStatus) !== 200 || data.quotaFinished) {
    throw new Error(`MyMemory: ${data.responseDetails || "gündəlik limit bitib"}`);
  }
  return data.responseData;
}

export async function translate({ text, source, target }) {
  let from = source === AUTO ? "Autodetect" : source;
  let translation = "";

  for (const chunk of split(text)) {
    const core = chunk.trim();
    if (!core) {
      translation += chunk;
      continue;
    }
    const result = await request(core, from, target);
    // Birinci hissədə tapılan dili qalan hissələr üçün də işlət.
    if (from === "Autodetect" && result.detectedLanguage) from = result.detectedLanguage;
    const start = chunk.indexOf(core);
    translation += chunk.slice(0, start) + result.translatedText + chunk.slice(start + core.length);
  }
  return { translation, detected: from === "Autodetect" ? source : from };
}
