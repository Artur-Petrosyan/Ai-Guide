import { useNavigate } from "react-router";
import { useSettings } from "../../app/settings.jsx";
import { Markup } from "./Markup.jsx";

// A static drawing (SVG or HTML) from a markup tree, in the reader's language and code language.
export function Figure({ tree }) {
  const { lang, code } = useSettings();
  const navigate = useNavigate();
  return <Markup nodes={tree} lang={lang} code={code} navigate={navigate} />;
}

// Any converted fragment that has no React component of its own (tables with nested markup, cards, charts…).
export function Html({ tree }) {
  const { lang, code } = useSettings();
  const navigate = useNavigate();
  return <Markup nodes={tree} lang={lang} code={code} navigate={navigate} />;
}
