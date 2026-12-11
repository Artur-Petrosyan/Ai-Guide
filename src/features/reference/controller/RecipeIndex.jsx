import CodeBlock from "../../code/controller/CodeBlock.jsx";
import useRecipeIndex from "../model/hooks/useRecipeIndex.js";
import RecipeIndexView from "../ui/RecipeIndexView.jsx";

// <RecipeIndex />: every recipe of the guide on one page.
const RecipeIndex = () => {
  const props = useRecipeIndex();
  const code = Object.fromEntries((props.recipes || []).map((r) => [r.key, <CodeBlock text={r.text} syntax="text" file={r.file} />]));
  return <RecipeIndexView {...props} code={code} />;
};

export default RecipeIndex;
