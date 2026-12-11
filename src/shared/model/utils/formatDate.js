// A date from the server ("2026-12-11 10:20:00", UTC) in the reader's language and time zone; "—" for none.
export function formatServerDate(value, lang) {
  if (!value) return "—";
  const d = new Date(`${value.replace(" ", "T")}Z`);
  return d.toLocaleString(lang === "ru" ? "ru-RU" : "en-GB", { dateStyle: "medium", timeStyle: "short" });
}
