import CodeBlock from "../../code/controller/CodeBlock.jsx";
import MarkdownPre from "../../code/controller/MarkdownPre.jsx";
import useRecipe from "../model/hooks/useRecipe.js";
import RecipeView from "../ui/RecipeView.jsx";

// <Recipe>```text file="prompt: new skill" …```</Recipe>, or <Recipe prompt={{ en, ru }} file="…" /> (converted lessons).
// agent="opencode" (or "claude"): shown only when the header's agent switch is on that agent.
const Recipe = ({ file = "prompt", prompt, agent, children }) => {
  const { hidden, labels, fenceProps } = useRecipe({ agent, children, fenceComponent: MarkdownPre });
  if (hidden) return null;
  let body = children;
  if (prompt) body = <CodeBlock text={prompt} syntax="text" file={file} />;
  else if (fenceProps) body = <MarkdownPre {...fenceProps} />;
  return <RecipeView labels={labels}>{body}</RecipeView>;
};

export default Recipe;
