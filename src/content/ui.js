// Səhifədə göstərdiyimiz pəncərənin ortaq hissəsi.
// Content script-lər eyni mühitdə işləyir, ona görə selection.js və highlight.js "ui"-ni görür.
const ui = (() => {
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

  let host = null;
  let owner = null; // pəncərəni kim açıb: "selection" və ya "highlight"

  // Brauzerin göstərdiyi pəncərə bir dənədir: yenisi köhnəsini əvəz edir.
  function show(element, rect, by) {
    host?.remove();
    host = document.createElement("div");
    owner = by;
    const root = host.attachShadow({ mode: "closed" });
    const style = document.createElement("style");
    style.textContent = STYLE;
    root.append(style, element);
    document.documentElement.append(host);
    place(element, rect);
  }

  // by verilibsə, yalnız onun açdığı pəncərəni bağla.
  function close(by) {
    if (by && owner !== by) return;
    host?.remove();
    host = null;
    owner = null;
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

  const isOurs = (event) => host !== null && event.composedPath().includes(host);
  const shownBy = () => owner;

  return { STYLE, show, close, place, el, isOurs, shownBy };
})();
