(() => {
  const STYLE = `
    :host { all: initial; }
    .btn, .card { position: fixed; z-index: 2147483647; box-sizing: border-box;
      font-family: system-ui, sans-serif; box-shadow: 0 4px 16px rgba(0,0,0,.25); }
    .btn { border: 0; border-radius: 6px; padding: 5px 10px; cursor: pointer;
      background: #1f5fbf; color: #fff; font-size: 13px; }
    .card { width: max-content; max-width: min(380px, calc(100vw - 16px)); max-height: 50vh;
      overflow: auto; padding: 10px 14px; border-radius: 8px; border: 1px solid #d5d9e0;
      background: #fff; color: #1a1d21; font-size: 15px; line-height: 1.45; }
    .meta { font-size: 12px; color: #5c6470; margin-bottom: 4px; }
    .text { white-space: pre-wrap; overflow-wrap: anywhere; }
    .row { position: fixed; z-index: 2147483647; display: flex; gap: 4px; }
    .row .btn { position: static; }
    .speak { border: 0; border-radius: 6px; padding: 2px 6px; cursor: pointer;
      background: transparent; color: inherit; font-size: 15px; line-height: 1; }
    .btn.speak { padding: 5px 8px; background: #1f5fbf; }
    .head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
    .save { margin-top: 8px; padding: 4px 10px; border: 1px solid #b9c0ca; border-radius: 6px;
      background: transparent; color: inherit; font: inherit; font-size: 13px; cursor: pointer; }
    .save:disabled { cursor: default; opacity: .75; }
    .error { color: #b3261e; }
    @media (prefers-color-scheme: dark) {
      .card { background: #23262b; color: #eceef1; border-color: #3d424a; }
      .meta { color: #a5adb8; }
      .error { color: #ffb4ab; }
    }`;

  let settings = { enabled: false, instant: false, source: "auto" };
  let host = null;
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
    host?.remove();
    host = null;
  }

  function show(element, rect) {
    host?.remove();
    host = document.createElement("div");
    const root = host.attachShadow({ mode: "closed" });
    const style = document.createElement("style");
    style.textContent = STYLE;
    root.append(style, element);
    document.documentElement.append(host);
    place(element, rect);
  }

  // Seçimin altında göstər; yer yoxdursa, üstündə.
  function place(element, rect) {
    const { width, height } = element.getBoundingClientRect();
    const below = rect.bottom + 8;
    const top = below + height <= innerHeight - 8 ? below : rect.top - height - 8;
    const clamp = (value, max) => Math.max(8, Math.min(value, max));
    element.style.top = `${clamp(top, innerHeight - height - 8)}px`;
    element.style.left = `${clamp(rect.left, innerWidth - width - 8)}px`;
  }

  function el(tag, className, text = "") {
    const node = document.createElement(tag);
    node.className = className;
    node.textContent = text;
    return node;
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
    const button = el("button", className, "🔊");
    button.title = "Amerika aksenti ilə oxu";
    button.setAttribute("aria-label", button.title);
    button.addEventListener("click", async () => {
      const result = await send({ type: "speak", text });
      if (!result?.ok) button.title = result?.error ?? "Səs oxunmadı.";
    });
    return button;
  }

  function createSaveButton({ text, translation, from, to }) {
    const button = el("button", "save", "Yadda saxla");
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
    const card = el("div", "card");
    card.append(el("div", "meta", "Tərcümə edilir…"));
    show(card, rect);

    const result = await send({ type: "translate", text });
    if (id !== requestId) return;

    if (result?.ok) {
      const body = el("div", "text", result.translation);
      body.dir = "auto";
      const head = el("div", "head");
      head.append(el("div", "meta", `${result.from} → ${result.to}`));
      if (result.fromCode?.startsWith("en")) head.append(createSpeakButton(text, "speak"));
      card.replaceChildren(head, body, createSaveButton(result));
    } else {
      card.replaceChildren(el("div", "error", result?.error ?? "Naməlum xəta."));
    }
    place(card, rect);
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
    const button = el("button", "btn", "Tərcümə et");
    button.addEventListener("click", () => translate(text, rect));
    if (!mayBeEnglish(text)) {
      show(button, rect);
      return;
    }
    const row = el("div", "row");
    row.append(button, createSpeakButton(text, "btn speak"));
    show(row, rect);
  }

  const isOurs = (event) => host !== null && event.composedPath().includes(host);

  document.addEventListener("mousedown", (event) => { if (!isOurs(event)) close(); }, true);
  document.addEventListener("mouseup", (event) => {
    if (event.button !== 0 || isOurs(event)) return;
    setTimeout(onSelect); // brauzer seçimi yeniləsin
  }, true);
  document.addEventListener("keydown", (event) => { if (event.key === "Escape") close(); }, true);
  document.addEventListener("scroll", (event) => { if (!isOurs(event)) close(); }, true);
})();
