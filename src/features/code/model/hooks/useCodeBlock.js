import useSettings from "../../../settings/model/hooks/useSettings.js";
import { pickText } from "../utils/codeText.js";
import { syntaxFor } from "../utils/highlighter.js";

// One code block. code: "py" | "js" marks a language variant; text may be { en, ru } when comments differ.
export default function useCodeBlock({ text, code, syntax, file }) {
  const { lang } = useSettings();
  return { text: pickText(text, lang).replace(/\n$/, ""), syntax: syntaxFor({ syntax, code, file }), file };
}
