import * as google from "./google.js";
import * as mymemory from "./mymemory.js";

// Hər provider eyni funksiyanı verir:
//   translate({ text, source, target }) -> { translation, detected }
// Sıra vacibdir: birinci alınmasa, növbəti yoxlanır.
const PROVIDERS = [
  ["google", google],
  ["mymemory", mymemory],
];

const COOLDOWN_MS = 30 * 60 * 1000; // limit qoyan servisə bu müddətdə sorğu atma
const cooldownKey = (name) => `cooldown:${name}`;

async function isCoolingDown(name) {
  const key = cooldownKey(name);
  const until = (await chrome.storage.session.get(key))[key] ?? 0;
  return Date.now() < until;
}

export async function translateWithFallback(request) {
  let lastError = new Error("Tərcümə servisləri müvəqqəti əlçatmazdır. Bir az sonra yenidən yoxla.");
  for (const [name, provider] of PROVIDERS) {
    if (await isCoolingDown(name)) continue;
    try {
      return await provider.translate(request);
    } catch (error) {
      lastError = error;
      if (error.rateLimited) {
        await chrome.storage.session.set({ [cooldownKey(name)]: Date.now() + COOLDOWN_MS });
      }
    }
  }
  throw lastError;
}
