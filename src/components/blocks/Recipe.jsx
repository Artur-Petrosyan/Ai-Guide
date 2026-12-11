import { Children, isValidElement } from "react";
import { RobotOutlined } from "@ant-design/icons";
import { useSettings } from "../../app/settings.jsx";
import { CodeBlock, MarkdownPre } from "../code/CodeTabs.jsx";

const T = {
  en: { title: "Recipe for Claude", hint: "Copy, fill in the [square brackets], and send it to Claude." },
  ru: { title: "Рецепт для Claude", hint: "Скопируйте, заполните поля в [квадратных скобках] и отправьте Claude." },
};

// A brief to hand to Claude. Write the prompt as a ```text fence inside <Recipe file="prompt: new skill">…</Recipe>,
// or pass prompt={{ en, ru }} (converted lessons).
export function Recipe({ file = "prompt", prompt, children }) {
  const { lang } = useSettings();
  const t = T[lang] || T.en;
  let body = null;
  if (prompt) body = <CodeBlock text={prompt} syntax="text" file={file} />;
  else {
    const fence = Children.toArray(children).find((c) => isValidElement(c) && c.type === MarkdownPre);
    body = fence ? <MarkdownPre {...fence.props} /> : children;
  }
  return (
    <div className="ag-recipe">
      <div className="ag-recipe-head">
        <RobotOutlined /> <b>{t.title}</b> <span>{t.hint}</span>
      </div>
      {body}
    </div>
  );
}
