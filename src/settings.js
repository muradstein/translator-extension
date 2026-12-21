import { AUTO } from "./languages.js";

export const DEFAULT_SETTINGS = {
  enabled: true,
  instant: false, // true: düyməsiz, seçən kimi tərcümə et
  source: AUTO,
  target: "az",
  provider: "google",
};

export function getSettings() {
  return chrome.storage.sync.get(DEFAULT_SETTINGS);
}

export function saveSettings(changes) {
  return chrome.storage.sync.set(changes);
}
