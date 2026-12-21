import { translateText } from "../translate.js";

const show = (id, text) => { document.getElementById(id).textContent = text; };

const id = new URLSearchParams(location.search).get("id");
const text = (await chrome.storage.session.get(id))[id] ?? "";
show("original", text);

try {
  const { translation, from, to } = await translateText(text);
  show("meta", `${from} → ${to}`);
  show("translation", translation);
} catch (error) {
  show("translation", error.message);
}
