// A whole number the way the reader writes it: 4,200 in English, 4 200 in Russian.
export const formatNumber = (n, lang) => Math.round(n).toLocaleString(lang === "en" ? "en-US" : "ru-RU");
