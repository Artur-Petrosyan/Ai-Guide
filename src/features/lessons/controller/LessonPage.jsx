import { MDXProvider } from "@mdx-js/react";
import mdxComponents from "../../blocks/controller/mdxComponents.jsx";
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
  return <LessonPageView {...props} body={body} />;
};

export default LessonPage;
