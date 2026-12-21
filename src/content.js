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
    .error { color: #b3261e; }
    @media (prefers-color-scheme: dark) {
      .card { background: #23262b; color: #eceef1; border-color: #3d424a; }
      .meta { color: #a5adb8; }
      .error { color: #ffb4ab; }
    }`;

  let settings = { enabled: false, instant: false };
  let host = null;
  let requestId = 0; // köhnə sorğunun cavabı yeni pəncərəyə düşməsin

  async function loadSettings() {
    const stored = await chrome.storage.sync.get(["enabled", "instant"]);
    settings = { enabled: stored.enabled !== false, instant: stored.instant === true };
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

  async function translate(text, rect) {
    const id = ++requestId;
    const card = el("div", "card");
    card.append(el("div", "meta", "Tərcümə edilir…"));
    show(card, rect);

    let result;
    try {
      result = await chrome.runtime.sendMessage({ type: "translate", text });
    } catch {
      result = { ok: false, error: "Extension yenilənib. Səhifəni refresh et." };
    }
    if (id !== requestId) return;

    if (result?.ok) {
      const body = el("div", "text", result.translation);
      body.dir = "auto";
      card.replaceChildren(el("div", "meta", `${result.from} → ${result.to}`), body);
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
    show(button, rect);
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
