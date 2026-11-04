import { translateTexts } from "../services/translator.js";

const translateButton = document.getElementById("translateButton");
const statusElement = document.getElementById("status");

// Lekérdezzük, hogy van-e már eltárolt fordítás.
async function getTranslationState(tabId) {
  try {
    return await chrome.tabs.sendMessage(tabId, {
      action: "GET_STATE",
    });
  } catch {
    return null;
  }
}

// A gomb feliratának frissítése.
function updateButton(isTranslated) {
  translateButton.textContent = isTranslated
    ? "Visszaállítás angolra"
    : "Fordítás magyarra";
}

// A popup megnyitásakor ellenőrizzük az aktuális állapotot.
async function initializePopup() {
  const [tab] = await chrome.tabs.query({
    active: true,
    currentWindow: true,
  });

  if (!tab || !tab.id) return;

  const state = await getTranslationState(tab.id);

  if (state && state.hasTranslations) {
    updateButton(state.isTranslated);
  }
}

// A gomb eseménykezelője.
translateButton.addEventListener("click", async () => {
  try {
    translateButton.disabled = true;

    const [tab] = await chrome.tabs.query({
      active: true,
      currentWindow: true,
    });

    if (!tab || !tab.id) {
      throw new Error("Nem található aktív böngészőlap.");
    }

    // Megnézzük, hogy van-e már eltárolt fordítás.
    let state = await getTranslationState(tab.id);

    // Ha még nincs, betöltjük a content scriptet.
    if (!state) {
      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        files: ["scripts/content.js"],
      });

      state = await getTranslationState(tab.id);
    }

    if (!state) {
      throw new Error("Nem sikerült elérni a weboldalt.");
    }

    // Ha már van fordítás, csak nyelvet váltunk.
    if (state.hasTranslations) {
      const result = await chrome.tabs.sendMessage(tab.id, {
        action: "TOGGLE_LANGUAGE",
      });

      if (!result || !result.success) {
        throw new Error("Nem sikerült átváltani a nyelvet.");
      }

      updateButton(result.isTranslated);

      statusElement.textContent = result.isTranslated
        ? "Az oldal magyar nyelvre váltott."
        : "Az eredeti angol szövegek visszaállítva.";

      return;
    }

    // Első fordítás.
    statusElement.textContent = "Weboldal vizsgálata...";

    const scanResult = await chrome.tabs.sendMessage(tab.id, {
      action: "SCAN_PAGE",
    });

    if (!scanResult || !scanResult.success) {
      throw new Error("Nem sikerült feldolgozni az oldalt.");
    }

    const texts = scanResult.texts;

    if (texts.length === 0) {
      statusElement.textContent = "Nem található fordítható szöveg.";
      return;
    }

    statusElement.textContent = `${texts.length} szövegrész fordítása...`;

    // Lefordítjuk a szövegeket.
    const translations = await translateTexts(texts);

    statusElement.textContent = "Fordítások alkalmazása...";

    // Elküldjük a fordításokat a weboldalnak.
    const applyResult = await chrome.tabs.sendMessage(tab.id, {
      action: "APPLY_TRANSLATIONS",
      translations: translations,
    });

    if (!applyResult || !applyResult.success) {
      throw new Error("Nem sikerült alkalmazni a fordításokat.");
    }

    updateButton(true);

    statusElement.textContent = `Sikeres fordítás! (${translations.length} szövegrész)`;
  } catch (error) {
    console.error("Fordito hiba:", error);

    statusElement.textContent = `Hiba: ${error.message}`;
  } finally {
    translateButton.disabled = false;
  }
});

// Popup indulásakor ellenőrizzük az oldal állapotát.
initializePopup();
