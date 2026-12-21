import { AUTO } from "./languages.js";

export const DEFAULT_SETTINGS = {
  enabled: true,
  instant: false, // true: düyməsiz, seçən kimi tərcümə et
  highlight: true, // söz dəftərindəki sözləri saytlarda rənglə
  source: AUTO,
  target: "az",
};

export function getSettings() {
  return chrome.storage.sync.get(DEFAULT_SETTINGS);
}

export function saveSettings(changes) {
  return chrome.storage.sync.set(changes);
}
