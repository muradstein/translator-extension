import { getWords, onWordsChanged, removeWord } from "../words.js";

const list = document.getElementById("list");
const count = document.getElementById("count");

function el(tag, className, text = "") {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
}

function createItem(word) {
  const text = el("div", "text", word.text);
  const translation = el("div", "translation", word.translation);
  text.dir = translation.dir = "auto";
  const date = new Date(word.createdAt).toLocaleDateString("az");

  const body = el("div", "body");
  body.append(text, translation, el("div", "meta", `${word.from} → ${word.to} · ${date}`));

  const button = el("button", "remove", "Sil");
  button.setAttribute("aria-label", `Sil: ${word.text}`);
  button.addEventListener("click", () => removeWord(word.id));

  const item = el("li", "");
  item.append(body, button);
  return item;
}

async function render() {
  const words = await getWords();
  count.textContent = words.length
    ? `${words.length} söz`
    : "Hələ söz yoxdur. Mətni tərcümə et və “Yadda saxla” düyməsini bas.";
  list.replaceChildren(...words.map(createItem));
}

onWordsChanged(render);
render();
