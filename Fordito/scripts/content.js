// Megakadályozzuk, hogy a script többször regisztrálja ugyanazt az eseményfigyelőt.
if (!globalThis.forditoInitialized) {
  globalThis.forditoInitialized = true;

  // Eltároljuk az oldal szövegeit és a fordításokat.
  globalThis.forditoTexts = [];
  globalThis.forditoIsTranslated = false;

  // Összegyűjti az oldal fordítható szövegeit.
  function collectPageTexts() {
    const excludedTags = [
      "SCRIPT",
      "STYLE",
      "NOSCRIPT",
      "CODE",
      "PRE",
      "SVG",
      "IFRAME",
    ];

    const walker = document.createTreeWalker(
      document.body,
      NodeFilter.SHOW_TEXT,
    );

    const texts = [];
    let node;

    while ((node = walker.nextNode())) {
      const originalText = node.textContent;
      const trimmedText = originalText.trim();
      const parent = node.parentElement;

      if (!trimmedText || !parent) continue;
      if (excludedTags.includes(parent.tagName)) continue;

      if (
        parent.closest(
          '[hidden], [aria-hidden="true"], [contenteditable="true"]',
        )
      )
        continue;

      const style = window.getComputedStyle(parent);

      if (style.display === "none" || style.visibility === "hidden") continue;

      texts.push({
        text: trimmedText,
        originalText: originalText,
        translatedText: null,
        node: node,
      });
    }

    globalThis.forditoTexts = texts;

    return texts;
  }

  // Megjeleníti a kiválasztott nyelvű szövegeket.
  function applyCurrentLanguage() {
    const texts = globalThis.forditoTexts;
    const isTranslated = globalThis.forditoIsTranslated;

    texts.forEach((item) => {
      // Ha az oldal időközben eltávolította az adott elemet,
      // nem próbáljuk módosítani.
      if (!item.node.isConnected) return;

      const text = isTranslated ? item.translatedText : item.originalText;

      item.node.textContent = text;
    });
  }

  // Elmenti a fordításokat, majd megjeleníti őket.
  function saveTranslations(translations) {
    const texts = globalThis.forditoTexts;

    if (!texts || translations.length !== texts.length) {
      return false;
    }

    texts.forEach((item, index) => {
      item.translatedText = translations[index];
    });

    globalThis.forditoIsTranslated = true;

    applyCurrentLanguage();

    return true;
  }

  // Átvált a magyar és az angol szövegek között.
  function toggleLanguage() {
    if (!globalThis.forditoTexts.length) {
      return false;
    }

    globalThis.forditoIsTranslated = !globalThis.forditoIsTranslated;

    applyCurrentLanguage();

    return true;
  }

  // Üzenetek fogadása a popup.js fájlból.
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.action === "SCAN_PAGE") {
      const texts = collectPageTexts();

      sendResponse({
        success: true,
        count: texts.length,
        texts: texts.map((item) => item.text),
      });
    }

    if (message.action === "APPLY_TRANSLATIONS") {
      const success = saveTranslations(message.translations);

      sendResponse({
        success: success,
      });
    }

    if (message.action === "TOGGLE_LANGUAGE") {
      const success = toggleLanguage();

      sendResponse({
        success: success,
        isTranslated: globalThis.forditoIsTranslated,
      });
    }

    if (message.action === "GET_STATE") {
      sendResponse({
        success: true,
        hasTranslations:
          globalThis.forditoTexts.length > 0 &&
          globalThis.forditoTexts.every((item) => item.translatedText !== null),
        isTranslated: globalThis.forditoIsTranslated,
      });
    }
  });
}
