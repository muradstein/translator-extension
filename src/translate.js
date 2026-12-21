import { languageName } from "./languages.js";
import { PROVIDERS } from "./providers/index.js";
import { getSettings } from "./settings.js";

const MAX_LENGTH = 5000;

export async function translateText(rawText) {
  const text = String(rawText ?? "").trim();
  if (!text) throw new Error("Mətn seçilməyib.");
  if (text.length > MAX_LENGTH) {
    throw new Error(`Mətn çox uzundur (maksimum ${MAX_LENGTH} simvol).`);
  }

  const { source, target, provider } = await getSettings();
  const { translation, detected } = await PROVIDERS[provider].translate({ text, source, target });
  return { translation, from: languageName(detected), to: languageName(target) };
}
