// Söz dəftərinin yaddaşı. Storage ilə yalnız bu fayl işləyir.
const KEY = "words";

export async function getWords() {
  const stored = await chrome.storage.local.get({ [KEY]: [] });
  return stored[KEY];
}

// Siyahını oxuyub dəyişir və geri yazır. Kilid iki dəyişikliyin bir-birini silməsinin qarşısını alır.
function updateWords(change) {
  return navigator.locks.request(KEY, async () => {
    const words = await getWords();
    await chrome.storage.local.set({ [KEY]: change(words) });
  });
}

const sameWord = (a, b) => a.to === b.to && a.text.toLowerCase() === b.text.toLowerCase();

// Eyni söz ikinci dəfə saxlansa, təkrarlanmır: köhnəsi yenisi ilə əvəz olunur.
export function addWord({ text, translation, from, to }) {
  const word = { id: crypto.randomUUID(), text, translation, from, to, createdAt: Date.now() };
  return updateWords((words) => [word, ...words.filter((old) => !sameWord(old, word))]);
}

export function removeWord(id) {
  return updateWords((words) => words.filter((word) => word.id !== id));
}

export function onWordsChanged(callback) {
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && changes[KEY]) callback();
  });
}
