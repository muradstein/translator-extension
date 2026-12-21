import { AUTO, LANGUAGES } from "../languages.js";
import { getSettings, saveSettings } from "../settings.js";

const settings = await getSettings();
const languages = Object.entries(LANGUAGES);

function setupSelect(id, options) {
  const select = document.getElementById(id);
  select.append(...options.map(([code, name]) => new Option(name, code)));
  select.value = settings[id];
  select.addEventListener("change", () => saveSettings({ [id]: select.value }));
}

function setupCheckbox(id) {
  const box = document.getElementById(id);
  box.checked = settings[id];
  box.addEventListener("change", () => saveSettings({ [id]: box.checked }));
}

setupSelect("source", [[AUTO, "Avtomatik müəyyən et"], ...languages]);
setupSelect("target", languages);
setupCheckbox("enabled");
setupCheckbox("instant");
setupCheckbox("highlight");

function openPage(buttonId, path) {
  document.getElementById(buttonId).addEventListener("click", () => {
    chrome.tabs.create({ url: chrome.runtime.getURL(path) });
  });
}

openPage("words", "src/words/words.html");
openPage("review", "src/review/review.html");
