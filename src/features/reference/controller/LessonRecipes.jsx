import CodeBlock from "../../code/controller/CodeBlock.jsx";
import useLessonRecipes from "../model/hooks/useLessonRecipes.js";
import LessonRecipesView from "../ui/LessonRecipesView.jsx";

// <LessonRecipes slug />: the "Recipe for Claude" card at the top of a lesson that has a recipe.
const LessonRecipes = ({ slug }) => {
  const props = useLessonRecipes(slug);
  if (!props.recipes.length) return null;
  const all = [...props.recipes, ...(props.review ? [props.review] : [])];
  const code = Object.fromEntries(all.filter((r) => r.open).map((r) => [r.key, <CodeBlock text={r.text} syntax="text" file={r.file} />]));
  return <LessonRecipesView {...props} code={code} />;
};

export default LessonRecipes;
