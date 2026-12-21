// Google Translate-in qeyri-rəsmi endpoint-i: açar tələb etmir, amma zəmanəti də yoxdur.
const URL_BASE = "https://translate.googleapis.com/translate_a/single";

export async function translate({ text, source, target }) {
  const params = new URLSearchParams({ client: "gtx", sl: source, tl: target, dt: "t" });
  const response = await fetch(`${URL_BASE}?${params}`, {
    method: "POST",
    body: new URLSearchParams({ q: text }),
  });

  if (response.status === 429) {
    const error = new Error("Google çox sorğuya görə müvəqqəti limit qoyub.");
    throw Object.assign(error, { rateLimited: true });
  }
  if (!response.ok) {
    throw new Error(`Tərcümə servisi xəta qaytardı (${response.status}).`);
  }

  const data = await response.json();
  const translation = (data?.[0] ?? []).map((part) => part?.[0] ?? "").join("");
  if (!translation) throw new Error("Tərcümə tapılmadı.");

  return { translation, detected: data[2] || source };
}
