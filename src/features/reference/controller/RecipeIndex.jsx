import CodeBlock from "../../code/controller/CodeBlock.jsx";
import useRecipeIndex from "../model/hooks/useRecipeIndex.js";
import RecipeIndexView from "../ui/RecipeIndexView.jsx";

// <RecipeIndex />: every recipe of the guide on one page. <RecipeIndex kind="review" />: the review recipes, made from
// the build recipes' requirements.
const RecipeIndex = ({ kind }) => {
  const props = useRecipeIndex(kind);
  const code = Object.fromEntries((props.recipes || []).map((r) => [r.key, <CodeBlock text={r.text} syntax="text" file={r.file} />]));
  return <RecipeIndexView {...props} code={code} />;
};

export default RecipeIndex;
