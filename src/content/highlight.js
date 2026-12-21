// Söz dəftərindəki sözləri səhifədə rəngləyir, üstünə gələndə tərcüməni göstərir.
//
// Məxfilik: səhifənin HTML-inə heç nə yazmırıq. Səhifənin öz kodu da DOM-u oxuya bilir və
// orada <mark> görsəydi, söz dəftərində nə olduğunu öyrənərdi. Ona görə sarı qutuları
// extension-un qapalı Shadow DOM-unda, sözlərin ekrandakı yerinə çəkirik: səhifə onları görmür.
(() => {
  const MAX_LEVEL = 5; // words.js-dəki ilə eyni: bu səviyyədə söz öyrənilmiş sayılır
  const TIME_BUDGET_MS = 8; // səhifə donmasın deyə bir dəfəyə bu qədər işləyirik
  // Bu elementlərin içindəki mətnə baxmırıq: kod, yazı sahələri, düymələr.
  const SKIP = "script, style, noscript, template, textarea, input, select, option, " +
    'button, code, pre, kbd, samp, [contenteditable]:not([contenteditable="false"])';
  // Şüşənin özü səhifədə durur və sayt ona öz CSS-ini yaza bilər (məsələn, onu kliklənən edib
  // sözlərin yerində "burada nəsə var?" deyə yoxlamaq üçün). Shadow DOM-un içindəki !important
  // səhifənin !important-ından güclüdür, ona görə şüşənin stillərini burada kilidləyirik.
  const STYLE = ui.STYLE + `
    :host { all: initial !important; display: block !important; position: fixed !important;
      inset: 0 auto auto 0 !important; width: 100vw !important; height: 100vh !important;
      margin: 0 !important; padding: 0 !important; border: 0 !important;
      overflow: clip !important; contain: strict !important; transform: none !important;
      filter: none !important; opacity: 1 !important; visibility: visible !important;
      pointer-events: none !important; z-index: 2147483646 !important; }
    .box { position: fixed; left: 0; top: 0; pointer-events: none !important;
      background: rgba(255, 200, 0, .32); border-radius: 2px; }
    .card { left: 0; top: 0; pointer-events: none !important; }`;

  let lookup = new Map(); // kiçik hərfli söz → söz obyekti
  let pattern = null;
  const entries = new Map(); // mətn hissəsi → [{ start, end, key }]
  const nearViewport = new Set(); // ekrana yaxın elementlər
  let pendingRoots = [];
  let scheduled = false;
  let overlay = null; // { host, layer, card }
  let drawn = []; // çəkilmiş qutular: { rect, key }
  let pointer = null;
  let hoveredKey = null;
  let frame = 0;
  const range = document.createRange();

  const mutations = new MutationObserver((records) => {
    for (const record of records) {
      if (record.type === "characterData") pendingRoots.push(record.target);
      else pendingRoots.push(...record.addedNodes);
    }
    schedule();
  });

  const intersections = new IntersectionObserver((list) => {
    for (const entry of list) {
      if (entry.isIntersecting) nearViewport.add(entry.target);
      else nearViewport.delete(entry.target);
    }
    requestRender();
  }, { rootMargin: "200px" });

  // Yalnız tək sözlər: hərf, apostrof və defis. Cümlələr işarələnmir.
  const isSingleWord = (text) => /^[\p{L}\p{M}'’-]{2,40}$/u.test(text);
  const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

  function buildPattern(words) {
    lookup = new Map();
    for (const word of words) {
      const text = word.text.trim();
      if ((word.level ?? 0) >= MAX_LEVEL || !isSingleWord(text)) continue;
      lookup.set(text.toLowerCase(), word);
    }
    if (lookup.size === 0) return null;
    // Uzun sözlər əvvəl: "runner" "run"-dan əvvəl yoxlanılsın.
    const alternatives = [...lookup.keys()].sort((a, b) => b.length - a.length).map(escape);
    // Söz sərhədi: "run" axtaranda "running"-in içi tapılmasın.
    return new RegExp(`(?<![\\p{L}\\p{M}\\p{N}_])(?:${alternatives.join("|")})(?![\\p{L}\\p{M}\\p{N}_])`, "giu");
  }

  // ---- Axtarış: hansı mətn hissəsində hansı söz var (səhifəyə heç nə yazmadan) ----

  function findMatches(textNode) {
    const parent = textNode.parentElement;
    if (!parent || parent.namespaceURI !== "http://www.w3.org/1999/xhtml") return [];
    if (parent.closest(SKIP)) return [];
    // "g" bayraqlı regex harada qaldığını yadda saxlayır; matchAll ondan başlamasın deyə sıfırlayırıq.
    pattern.lastIndex = 0;
    const matches = [];
    for (const match of textNode.data.matchAll(pattern)) {
      const key = match[0].toLowerCase();
      if (lookup.has(key)) matches.push({ start: match.index, end: match.index + match[0].length, key });
    }
    return matches;
  }

  function index(textNode) {
    const matches = findMatches(textNode);
    if (matches.length === 0) {
      entries.delete(textNode);
      return;
    }
    entries.set(textNode, matches);
    intersections.observe(textNode.parentElement);
  }

  function collect(root) {
    if (root.nodeType === Node.TEXT_NODE) {
      index(root);
      return;
    }
    if (root.nodeType !== Node.ELEMENT_NODE || root.closest(SKIP)) return;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) index(walker.currentNode);
  }

  function schedule() {
    if (scheduled || !pattern) return;
    scheduled = true;
    requestIdleCallback(work, { timeout: 1000 });
  }

  function work() {
    scheduled = false;
    if (!pattern) return;
    const end = performance.now() + TIME_BUDGET_MS;
    while (pendingRoots.length && performance.now() < end) collect(pendingRoots.shift());
    if (pendingRoots.length) schedule();
    requestRender();
  }

  // ---- Çəkmək: ekrandakı sözlərin üstünə şüşədə sarı qutu ----

  function createOverlay() {
    const host = document.createElement("div");
    const root = host.attachShadow({ mode: "closed" });
    const style = document.createElement("style");
    style.textContent = STYLE;
    const layer = document.createElement("div");
    const card = ui.el("div", "card");
    card.hidden = true;
    root.append(style, layer, card);
    return { host, layer, card };
  }

  function requestRender() {
    if (overlay && !frame) frame = requestAnimationFrame(render);
  }

  // Sözün üstündə başqa bir şey (məsələn, açılan pəncərə) varsa, qutu çəkmirik.
  function isOnTop(parent, rect) {
    const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
    return Boolean(hit) && (hit === parent || parent.contains(hit) || hit.contains(parent));
  }

  function visibleRects(textNode, match) {
    if (textNode.data.slice(match.start, match.end).toLowerCase() !== match.key) return [];
    range.setStart(textNode, match.start);
    range.setEnd(textNode, match.end);
    // Qutunu ekranın sərhədində kəsirik: ekrandan kənara çıxmasın və şüşənin ölçüsü heç nə xəbər verməsin.
    return [...range.getClientRects()].flatMap((rect) => {
      const left = Math.max(rect.left, 0);
      const top = Math.max(rect.top, 0);
      const right = Math.min(rect.right, innerWidth);
      const bottom = Math.min(rect.bottom, innerHeight);
      return right > left && bottom > top ? [new DOMRect(left, top, right - left, bottom - top)] : [];
    });
  }

  // Səhifə şüşəni silibsə, onu burada geri qaytarmırıq: bu, səhifədə söz olub-olmamasından asılı
  // olardı və sayt şüşənin geri gəlib-gəlmədiyinə baxıb nəticə çıxarardı. Yalnız refresh() qaytarır.
  function render() {
    frame = 0;
    if (!overlay?.host.isConnected) return;

    const next = [];
    for (const [textNode, matches] of entries) {
      const parent = textNode.parentElement;
      if (!textNode.isConnected || !parent) {
        entries.delete(textNode);
        continue;
      }
      if (!nearViewport.has(parent)) continue;
      if (!parent.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
      for (const match of matches) {
        for (const rect of visibleRects(textNode, match)) {
          if (isOnTop(parent, rect)) next.push({ rect, key: match.key });
        }
      }
    }
    drawn = next;

    const { layer } = overlay;
    while (layer.children.length < drawn.length) layer.append(ui.el("div", "box"));
    while (layer.children.length > drawn.length) layer.lastChild.remove();
    // Qutunu left/top ilə yox, transform ilə yerləşdiririk. Brauzer left/top dəyişikliyini
    // "layout shift" kimi qeyd edir və koordinatları sayta bildirir; transform-u isə qeyd etmir.
    drawn.forEach(({ rect }, i) => {
      const box = layer.children[i].style;
      box.transform = `translate(${rect.left}px, ${rect.top}px)`;
      box.width = `${rect.width}px`;
      box.height = `${rect.height}px`;
    });
    updateHover();
  }

  // ---- Üstünə gələndə tərcümə ----

  function updateHover() {
    const hit = pointer && drawn.find(({ rect }) =>
      pointer.x >= rect.left && pointer.x <= rect.right && pointer.y >= rect.top && pointer.y <= rect.bottom);
    // Seçim pəncərəsi açıqdırsa, tərcüməni göstərmirik.
    const key = hit && ui.shownBy() === null ? hit.key : null;
    const { card } = overlay;
    if (!key) {
      hoveredKey = null;
      card.hidden = true;
      return;
    }
    if (key !== hoveredKey) {
      const word = lookup.get(key);
      const body = ui.el("div", "text", word.translation);
      body.dir = "auto";
      card.replaceChildren(ui.el("div", "meta", `Söz dəftərindən · səviyyə ${word.level ?? 0}/${MAX_LEVEL}`), body);
      hoveredKey = key;
    }
    card.hidden = false;
    placeCard(card, hit.rect);
  }

  // ui.place kimi: sözün altında, yer yoxdursa üstündə. Fərq: transform ilə (səbəbi render()-dədir).
  function placeCard(card, rect) {
    const { width, height } = card.getBoundingClientRect();
    const below = rect.bottom + 8;
    const top = below + height <= innerHeight - 8 ? below : rect.top - height - 8;
    const clamp = (value, max) => Math.max(8, Math.min(value, max));
    card.style.transform =
      `translate(${clamp(rect.left, innerWidth - width - 8)}px, ${clamp(top, innerHeight - height - 8)}px)`;
  }

  document.addEventListener("mousemove", (event) => {
    // Saytın öz kodu saxta siçan hərəkəti göndərib sözlərin yerini yoxlaya bilər; yalnız əsl hərəkətə baxırıq.
    if (!event.isTrusted) return;
    pointer = { x: event.clientX, y: event.clientY };
    if (overlay) updateHover();
  }, { passive: true, capture: true });
  document.addEventListener("mouseleave", () => {
    pointer = null;
    if (overlay) updateHover();
  });
  addEventListener("scroll", requestRender, { passive: true, capture: true });
  addEventListener("resize", requestRender, { passive: true });
  // Şəkil yüklənəndə və ya səhifə dəyişəndə mətnin yeri sürüşə bilər; arabir yeniləyirik.
  setInterval(() => {
    if (!document.hidden && entries.size) requestRender();
  }, 1000);

  // ---- Ayarlar və söz dəftəri dəyişəndə ----

  async function refresh() {
    const [{ enabled, highlight }, { words = [] }] = await Promise.all([
      chrome.storage.sync.get(["enabled", "highlight"]),
      chrome.storage.local.get("words"),
    ]);
    mutations.disconnect();
    intersections.disconnect();
    entries.clear();
    nearViewport.clear();
    pendingRoots = [];
    drawn = [];
    hoveredKey = null;

    pattern = enabled === false || highlight === false ? null : buildPattern(words);
    if (!pattern || !document.body) {
      overlay?.host.remove();
      overlay = null;
      return;
    }
    // Şüşə səhifədə söz olub-olmamasından asılı olmayaraq qoyulur, ki onun varlığı da heç nə xəbər verməsin.
    overlay ??= createOverlay();
    overlay.layer.replaceChildren();
    overlay.card.hidden = true;
    if (!overlay.host.isConnected) document.documentElement.append(overlay.host);

    pendingRoots.push(document.body);
    mutations.observe(document.body, { childList: true, subtree: true, characterData: true });
    schedule();
  }

  // Təkrar rejimində səviyyələr tez-tez dəyişir, ona görə hər dəyişiklikdə dərhal yox, bir az sonra yeniləyirik.
  let refreshTimer = 0;
  chrome.storage.onChanged.addListener((changes, area) => {
    const relevant = area === "local" ? changes.words : changes.highlight || changes.enabled;
    if (!relevant) return;
    clearTimeout(refreshTimer);
    refreshTimer = setTimeout(refresh, 500);
  });
  refresh();
})();
