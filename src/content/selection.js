// Seçilmiş mətni tərcümə edir. Pəncərələri ui.js göstərir.
(() => {
  let settings = { enabled: false, instant: false, source: "auto" };
  let requestId = 0; // köhnə sorğunun cavabı yeni pəncərəyə düşməsin

  async function loadSettings() {
    const stored = await chrome.storage.sync.get(["enabled", "instant", "source"]);
    settings = {
      enabled: stored.enabled !== false,
      instant: stored.instant === true,
      source: stored.source ?? "auto",
    };
    if (!settings.enabled) close();
  }
  loadSettings();
  chrome.storage.onChanged.addListener(loadSettings);

  function close() {
    requestId++;
    ui.close();
  }

  // Arxa plana mesaj göndərir; nəticə həmişə { ok, ... } formasındadır.
  async function send(message) {
    try {
      return await chrome.runtime.sendMessage(message);
    } catch {
      return { ok: false, error: "Extension yenilənib. Səhifəni refresh et." };
    }
  }

  // Səs yalnız ingiliscə üçündür: mətndə latın hərfi olmalı və mənbə dili ingilis və ya avtomatik olmalıdır.
  function mayBeEnglish(text) {
    return ["auto", "en"].includes(settings.source) && /\p{Script=Latin}/u.test(text);
  }

  function createSpeakButton(text, className) {
    const button = ui.el("button", className, "🔊");
    button.title = "Amerika aksenti ilə oxu";
    button.setAttribute("aria-label", button.title);
    button.addEventListener("click", async () => {
      const result = await send({ type: "speak", text });
      if (!result?.ok) button.title = result?.error ?? "Səs oxunmadı.";
    });
    return button;
  }

  function createSaveButton({ text, translation, from, to }) {
    const button = ui.el("button", "save", "Yadda saxla");
    button.addEventListener("click", async () => {
      button.disabled = true;
      const result = await send({ type: "saveWord", word: { text, translation, from, to } });
      button.textContent = result?.ok ? "Saxlanıldı ✓" : "Alınmadı, yenidən yoxla";
      button.disabled = Boolean(result?.ok);
    });
    return button;
  }

  async function translate(text, rect) {
    const id = ++requestId;
    const card = ui.el("div", "card");
    card.append(ui.el("div", "meta", "Tərcümə edilir…"));
    ui.show(card, rect, "selection");

    const result = await send({ type: "translate", text });
    if (id !== requestId) return;

    if (result?.ok) {
      const body = ui.el("div", "text", result.translation);
      body.dir = "auto";
      const head = ui.el("div", "head");
      head.append(ui.el("div", "meta", `${result.from} → ${result.to}`));
      if (result.fromCode?.startsWith("en")) head.append(createSpeakButton(text, "speak"));
      card.replaceChildren(head, body, createSaveButton(result));
    } else {
      card.replaceChildren(ui.el("div", "error", result?.error ?? "Naməlum xəta."));
    }
    ui.place(card, rect);
  }

  function onSelect() {
    if (!settings.enabled) return;
    if (document.activeElement?.matches("input, textarea")) return;
    const selection = getSelection();
    const text = selection.toString().trim();
    // Yalnız rəqəm və işarədən ibarət seçimləri keç.
    if (!selection.rangeCount || !/\p{L}/u.test(text)) return;

    const rect = selection.getRangeAt(0).getBoundingClientRect();
    if (settings.instant) {
      translate(text, rect);
      return;
    }
    const button = ui.el("button", "btn", "Tərcümə et");
    button.addEventListener("click", () => translate(text, rect));
    if (!mayBeEnglish(text)) {
      ui.show(button, rect, "selection");
      return;
    }
    const row = ui.el("div", "row");
    row.append(button, createSpeakButton(text, "btn speak"));
    ui.show(row, rect, "selection");
  }

  document.addEventListener("mousedown", (event) => { if (!ui.isOurs(event)) close(); }, true);
  document.addEventListener("mouseup", (event) => {
    if (event.button !== 0 || ui.isOurs(event)) return;
    setTimeout(onSelect); // brauzer seçimi yeniləsin
  }, true);
  document.addEventListener("keydown", (event) => { if (event.key === "Escape") close(); }, true);
  document.addEventListener("scroll", (event) => { if (!ui.isOurs(event)) close(); }, true);
})();
