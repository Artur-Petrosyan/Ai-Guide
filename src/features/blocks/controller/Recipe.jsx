import CodeBlock from "../../code/controller/CodeBlock.jsx";
import MarkdownPre from "../../code/controller/MarkdownPre.jsx";
import useRecipe from "../model/hooks/useRecipe.js";
import RecipeView from "../ui/RecipeView.jsx";

// <Recipe>```text file="prompt: new skill" …```</Recipe>, or <Recipe prompt={{ en, ru }} file="…" /> (converted lessons).
const Recipe = ({ file = "prompt", prompt, children }) => {
  const { labels, fenceProps } = useRecipe({ children, fenceComponent: MarkdownPre });
  let body = children;
  if (prompt) body = <CodeBlock text={prompt} syntax="text" file={file} />;
  else if (fenceProps) body = <MarkdownPre {...fenceProps} />;
  return <RecipeView labels={labels}>{body}</RecipeView>;
};

export default Recipe;
