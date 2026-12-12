import { MDXProvider } from "@mdx-js/react";
import mdxComponents from "../../blocks/controller/mdxComponents.jsx";
import LessonRecipes from "../../reference/controller/LessonRecipes.jsx";
import useLessonPage from "../model/hooks/useLessonPage.js";
import LessonPageView from "../ui/LessonPageView.jsx";
import NotFound from "./NotFound.jsx";

// /learn/:slug
const LessonPage = () => {
  const { found, Body, ...props } = useLessonPage();
  if (!found) return <NotFound />;
  const body = Body && (
    <MDXProvider components={mdxComponents}>
      <Body />
    </MDXProvider>
  );
  // a lesson with a recipe for Claude shows it first, as a card under the title
  return <LessonPageView {...props} body={body} recipes={Body && <LessonRecipes slug={props.slug} />} />;
};

export default LessonPage;
