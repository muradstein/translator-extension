import { translateText } from "./translate.js";
import { speak } from "./speech.js";
import { addWord } from "./words.js";

const MENU_ID = "translate-selection";

// content.js-dən gələn hər mesaj növünə uyğun funksiya.
const HANDLERS = {
  translate: (message) => translateText(message.text),
  saveWord: (message) => addWord(message.word),
  speak: (message) => speak(message.text),
};

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  const handler = HANDLERS[message?.type];
  if (!handler) return;
  handler(message).then(
    (result) => sendResponse({ ok: true, ...result }),
    (error) => sendResponse({ ok: false, error: error.message }),
  );
  return true; // cavab asinxron gələcək
});

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({ id: MENU_ID, title: "Tərcümə et", contexts: ["selection"] });
  });
});

// Sağ klik nəticəni ayrıca pəncərədə açır, çünki PDF-də content.js işləmir.
chrome.contextMenus.onClicked.addListener(async (info) => {
  if (info.menuItemId !== MENU_ID) return;
  const id = crypto.randomUUID();
  await chrome.storage.session.set({ [id]: info.selectionText ?? "" });
  await chrome.windows.create({
    url: chrome.runtime.getURL(`src/result/result.html?id=${id}`),
    type: "popup",
    width: 460,
    height: 360,
  });
});
