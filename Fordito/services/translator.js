const API_URL = "http://127.0.0.1:5000/translate";

// Egyetlen szöveg lefordítása.
async function translateText(text) {
  const response = await fetch(API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      q: text,
      source: "en",
      target: "hu",
      format: "text",
    }),
  });

  if (!response.ok) {
    throw new Error(`Fordítási API-hiba: ${response.status}`);
  }

  const data = await response.json();

  if (!data.translatedText) {
    throw new Error("A fordító nem adott vissza fordítást.");
  }

  return data.translatedText;
}

// Több szöveg fordítása, egyszerre legfeljebb négy kéréssel.
export async function translateTexts(texts) {
  const translations = [];
  const batchSize = 4;

  for (let i = 0; i < texts.length; i += batchSize) {
    const batch = texts.slice(i, i + batchSize);

    const translatedBatch = await Promise.all(
      batch.map((text) => translateText(text)),
    );

    translations.push(...translatedBatch);
  }

  return translations;
}
