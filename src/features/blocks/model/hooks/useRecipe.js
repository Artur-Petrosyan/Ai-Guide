import { Children, isValidElement } from "react";
import useSettings from "../../../settings/model/hooks/useSettings.js";

const LABELS = {
  claude: {
    en: { title: "Recipe for Claude", hint: "Copy, fill in the [square brackets], and send it to Claude." },
    ru: { title: "Рецепт для Claude", hint: "Скопируйте, заполните поля в [квадратных скобках] и отправьте Claude." },
  },
  opencode: {
    en: { title: "Recipe for OpenCode", hint: "Copy, fill in the [square brackets], and send it to OpenCode." },
    ru: { title: "Рецепт для OpenCode", hint: "Скопируйте, заполните поля в [квадратных скобках] и отправьте OpenCode." },
  },
};

// A brief to hand to a coding agent: the labels, whether it shows (agent="claude" or "opencode": only with that agent
// chosen in the header; no agent: always, as a recipe for Claude), and the prompt — the first markdown fence among the children
// (fenceComponent: what MDX renders fences with), or none (then the children are shown as they are).
export default function useRecipe({ agent, children, fenceComponent }) {
  const { lang, agent: chosen } = useSettings();
  const fence = Children.toArray(children).find((c) => isValidElement(c) && c.type === fenceComponent);
  const forAgent = LABELS[agent || "claude"];
  return { hidden: Boolean(agent && agent !== chosen), labels: forAgent[lang] || forAgent.en, fenceProps: fence ? fence.props : null };
}
