// Brauzerin daxili səsi ilə Amerika ingiliscəsində oxuyur. İnternetə sorğu getmir.
const LANG = "en-US";

// Sistemdə zarafat səsləri də var (məs., macOS-da "Bubbles"), ona görə səsi sıra ilə seçirik.
const PREFERRED = [
  /\((Premium|Enhanced)\)/,
  /^Samantha\b/,
  /^(Ava|Allison|Susan|Tom|Alex|Evan|Nathan|Zoe|Joelle|Noelle)\b/,
  /^Google US English/,
  /^(Reed|Flo|Eddy|Sandy|Shelley|Rocko)\b/,
];

// Brauzer səs siyahısını ilk sorğuda yükləməyə başlayır, ona görə boş gəlsə bir az gözləyirik.
async function getVoices() {
  for (let attempt = 0; attempt < 5; attempt++) {
    const voices = await chrome.tts.getVoices();
    if (voices.length > 0) return voices;
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  return [];
}

async function pickVoice() {
  const voices = (await getVoices()).filter((voice) => voice.lang === LANG);
  for (const pattern of PREFERRED) {
    const voice = voices.find((v) => pattern.test(v.voiceName ?? ""));
    if (voice) return voice.voiceName;
  }
  return undefined; // brauzer en-US üçün öz standart səsini seçəcək
}

export async function speak(rawText) {
  const text = String(rawText ?? "").trim();
  if (!text) throw new Error("Oxunacaq mətn yoxdur.");
  const voiceName = await pickVoice();

  return new Promise((resolve, reject) => {
    chrome.tts.speak(text, {
      lang: LANG,
      voiceName,
      rate: 0.9,
      onEvent: (event) => {
        if (event.type === "start" || event.type === "end") resolve();
        if (event.type === "error") reject(new Error(event.errorMessage || "Səs oxunmadı."));
      },
    }, () => {
      if (chrome.runtime.lastError) reject(new Error(chrome.runtime.lastError.message));
    });
  });
}
