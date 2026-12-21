import { getWords, MAX_LEVEL, recordAnswer } from "../words.js";

const $ = (id) => document.getElementById(id);
const score = { known: 0, unknown: 0 };
let current = null;

// Səviyyəsi aşağı olan söz daha çox şans alır: 0-da 6, 5-də 1.
function pickWord(words) {
  const choices = words.length > 1 ? words.filter((word) => word.id !== current?.id) : words;
  const weight = (word) => MAX_LEVEL + 1 - (word.level ?? 0);
  let ticket = Math.random() * choices.reduce((sum, word) => sum + weight(word), 0);
  return choices.find((word) => (ticket -= weight(word)) < 0) ?? choices.at(-1);
}

function setRevealed(revealed) {
  $("translation").hidden = !revealed;
  $("show").hidden = revealed;
  $("known").hidden = $("unknown").hidden = !revealed;
  (revealed ? $("known") : $("show")).focus();
}

async function next() {
  const words = await getWords();
  $("score").textContent = `Bildim: ${score.known} · Bilmədim: ${score.unknown}`;
  if (words.length === 0) {
    current = null;
    $("text").textContent = "Hələ söz yoxdur.";
    $("meta").textContent = "Əvvəlcə tərcümə pəncərəsində “Yadda saxla” düyməsi ilə söz saxla.";
    $("show").hidden = $("hint").hidden = true;
    return;
  }
  current = pickWord(words);
  $("text").textContent = current.text;
  $("translation").textContent = current.translation;
  $("meta").textContent = `${current.from} → ${current.to} · səviyyə ${current.level ?? 0}/${MAX_LEVEL}`;
  setRevealed(false);
}

async function answer(known) {
  if (!current || $("known").hidden) return;
  score[known ? "known" : "unknown"]++;
  await recordAnswer(current.id, known);
  await next();
}

$("show").addEventListener("click", () => setRevealed(true));
$("known").addEventListener("click", () => answer(true));
$("unknown").addEventListener("click", () => answer(false));

document.addEventListener("keydown", (event) => {
  if (event.repeat || !current) return;
  if (event.key === " " && !$("show").hidden) {
    event.preventDefault();
    setRevealed(true);
  } else if (event.key === "1") {
    answer(true);
  } else if (event.key === "2") {
    answer(false);
  }
});

next();
