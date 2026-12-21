import { translateText } from "../translate.js";
import { addWord } from "../words.js";

const show = (id, text) => { document.getElementById(id).textContent = text; };

const id = new URLSearchParams(location.search).get("id");
const text = (await chrome.storage.session.get(id))[id] ?? "";
show("original", text);

try {
  const result = await translateText(text);
  show("meta", `${result.from} → ${result.to}`);
  show("translation", result.translation);

  const button = document.getElementById("save");
  button.hidden = false;
  button.addEventListener("click", async () => {
    button.disabled = true;
    await addWord(result);
    button.textContent = "Saxlanıldı ✓";
  });
} catch (error) {
  show("translation", error.message);
}
