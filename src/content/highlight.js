// Söz dəftərindəki sözləri səhifədə rəngləyir, üstünə gələndə tərcüməni göstərir.
(() => {
  const ATTR = "data-ste-word";
  const MAX_LEVEL = 5; // words.js-dəki ilə eyni: bu səviyyədə söz öyrənilmiş sayılır
  const TIME_BUDGET_MS = 8; // səhifə donmasın deyə bir dəfəyə bu qədər işləyirik
  const MARK_STYLE = "background: rgba(255, 200, 0, .35); color: inherit; padding: 0; " +
    "border-radius: 2px; cursor: help;";
  // Bu elementlərin içinə toxunmuruq: kod, yazı sahələri, düymələr və öz işarələrimiz.
  const SKIP = "script, style, noscript, template, textarea, input, select, option, " +
    `button, code, pre, kbd, samp, [contenteditable]:not([contenteditable="false"]), mark[${ATTR}]`;

  let lookup = new Map(); // kiçik hərfli söz → söz obyekti
  let pattern = null;
  let pendingRoots = [];
  let pendingNodes = [];
  let scheduled = false;
  let hideTimer = 0;

  const observer = new MutationObserver((records) => {
    for (const record of records) pendingRoots.push(...record.addedNodes);
    schedule();
  });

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

  function accepts(textNode) {
    const parent = textNode.parentElement;
    if (!parent || parent.namespaceURI !== "http://www.w3.org/1999/xhtml") return false;
    if (parent.closest(SKIP)) return false;
    // "g" bayraqlı regex test()-dən sonra harada qaldığını yadda saxlayır; sıfırlamasaq,
    // matchAll() axtarışa ortadan başlayar və birinci sözü ötürər.
    pattern.lastIndex = 0;
    const found = pattern.test(textNode.data);
    pattern.lastIndex = 0;
    return found;
  }

  function collect(root) {
    if (root.nodeType === Node.TEXT_NODE) {
      if (accepts(root)) pendingNodes.push(root);
      return;
    }
    if (root.nodeType !== Node.ELEMENT_NODE || root.closest(SKIP)) return;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: (node) => (accepts(node) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT),
    });
    while (walker.nextNode()) pendingNodes.push(walker.currentNode);
  }

  // Mətn hissəsini parçalara bölür: adi mətn + <mark> + adi mətn...
  function wrap(textNode) {
    const text = textNode.data;
    const fragment = document.createDocumentFragment();
    let last = 0;
    for (const match of text.matchAll(pattern)) {
      if (!lookup.has(match[0].toLowerCase())) continue;
      fragment.append(text.slice(last, match.index));
      const mark = document.createElement("mark");
      mark.setAttribute(ATTR, match[0].toLowerCase());
      mark.style.cssText = MARK_STYLE;
      mark.textContent = match[0];
      fragment.append(mark);
      last = match.index + match[0].length;
    }
    if (last === 0) return;
    fragment.append(text.slice(last));
    textNode.replaceWith(fragment);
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
    while (performance.now() < end && (pendingNodes.length || pendingRoots.length)) {
      if (pendingNodes.length === 0) {
        collect(pendingRoots.shift());
        continue;
      }
      const node = pendingNodes.pop();
      if (node.isConnected) wrap(node);
    }
    observer.takeRecords(); // bunlar bizim öz dəyişikliklərimizdir, yenidən yoxlamağa ehtiyac yoxdur
    if (pendingNodes.length || pendingRoots.length) schedule();
  }

  function unwrapAll() {
    for (const mark of document.querySelectorAll(`mark[${ATTR}]`)) {
      mark.replaceWith(mark.textContent);
    }
    observer.takeRecords();
  }

  async function refresh() {
    const [{ highlight }, { words = [] }] = await Promise.all([
      chrome.storage.sync.get("highlight"),
      chrome.storage.local.get("words"),
    ]);
    observer.disconnect();
    pendingRoots = [];
    pendingNodes = [];
    ui.close("highlight");
    unwrapAll();

    pattern = highlight === false ? null : buildPattern(words);
    if (!pattern || !document.body) return;
    pendingRoots.push(document.body);
    observer.observe(document.body, { childList: true, subtree: true });
    schedule();
  }

  // Təkrar rejimində səviyyələr tez-tez dəyişir, ona görə hər dəyişiklikdə dərhal yox, bir az sonra yeniləyirik.
  let refreshTimer = 0;
  chrome.storage.onChanged.addListener((changes, area) => {
    if (!(area === "local" && changes.words) && !(area === "sync" && changes.highlight)) return;
    clearTimeout(refreshTimer);
    refreshTimer = setTimeout(refresh, 500);
  });
  refresh();

  function showCard(mark) {
    const word = lookup.get(mark.getAttribute(ATTR));
    if (!word) return;
    const body = ui.el("div", "text", word.translation);
    body.dir = "auto";
    const card = ui.el("div", "card");
    card.append(ui.el("div", "meta", `Söz dəftərindən · səviyyə ${word.level ?? 0}/${MAX_LEVEL}`), body);
    card.addEventListener("mouseenter", () => clearTimeout(hideTimer));
    card.addEventListener("mouseleave", hideSoon);
    ui.show(card, mark.getBoundingClientRect(), "highlight");
  }

  function hideSoon() {
    clearTimeout(hideTimer);
    hideTimer = setTimeout(() => ui.close("highlight"), 250);
  }

  // Seçim pəncərəsi açıqdırsa, onu əvəz etmirik.
  document.addEventListener("mouseover", (event) => {
    const mark = event.target.closest?.(`mark[${ATTR}]`);
    if (!mark || ui.shownBy() === "selection") return;
    clearTimeout(hideTimer);
    showCard(mark);
  });
  document.addEventListener("mouseout", (event) => {
    if (event.target.closest?.(`mark[${ATTR}]`)) hideSoon();
  });
})();
