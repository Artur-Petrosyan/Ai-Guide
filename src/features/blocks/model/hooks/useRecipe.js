import { Children, isValidElement } from "react";
import useSettings from "../../../settings/model/hooks/useSettings.js";

const LABELS = {
  en: { title: "Recipe for Claude", hint: "Copy, fill in the [square brackets], and send it to Claude." },
  ru: { title: "Рецепт для Claude", hint: "Скопируйте, заполните поля в [квадратных скобках] и отправьте Claude." },
};

// A brief to hand to Claude: the labels, and the prompt — the first markdown fence among the children
// (fenceComponent: what MDX renders fences with), or none (then the children are shown as they are).
export default function useRecipe({ children, fenceComponent }) {
  const { lang } = useSettings();
  const fence = Children.toArray(children).find((c) => isValidElement(c) && c.type === fenceComponent);
  return { labels: LABELS[lang] || LABELS.en, fenceProps: fence ? fence.props : null };
}
