import { Tag } from "antd";
import { ta } from "../../i18n/accountUi.js";

const COLORS = { draft: "default", review: "gold", published: "green" };

export function StatusTag({ status, lang }) {
  return <Tag color={COLORS[status]}>{ta(lang, status)}</Tag>;
}

// A date from the server ("2026-12-11 10:20:00", UTC) in the reader's language and time zone.
export function when(value, lang) {
  if (!value) return "—";
  const d = new Date(`${value.replace(" ", "T")}Z`);
  return d.toLocaleString(lang === "ru" ? "ru-RU" : "en-GB", { dateStyle: "medium", timeStyle: "short" });
}
