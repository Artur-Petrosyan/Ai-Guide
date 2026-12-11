import { Link } from "react-router";
import { Player } from "../blocks/Player.jsx";
import { Figure, Html } from "../blocks/Figure.jsx";
import { Callout, Do, DoDont, Dont, Note, Pill, Steps } from "../blocks/TextBlocks.jsx";
import { Cite, SourceList } from "../blocks/Cite.jsx";
import { Recipe } from "../blocks/Recipe.jsx";
import { Intro, OnlyCode } from "../blocks/Intro.jsx";
import { InShort } from "../blocks/InShort.jsx";
import { LessonMap } from "../blocks/LessonMap.jsx";
import { RecipeIndex } from "../blocks/RecipeIndex.jsx";
import { SourceIndex } from "../blocks/SourceIndex.jsx";
import { CodeBlock, CodeTabs, MarkdownPre } from "../code/CodeTabs.jsx";
import { AttentionWidget } from "../widgets/AttentionWidget.jsx";
import { CacheCalc } from "../widgets/CacheCalc.jsx";
import { ImageCalc } from "../widgets/ImageCalc.jsx";

// Everything a lesson file can use without importing it: plain Markdown elements, and the lesson blocks.

function Heading({ as: Tag, id, children, ...rest }) {
  return (
    <Tag id={id} {...rest}>
      {children}
      {id && (
        <a className="ag-anchor" href={`#${id}`} aria-label="Link to this section">
          #
        </a>
      )}
    </Tag>
  );
}

function SmartLink({ href = "", children, ...rest }) {
  if (href.startsWith("/")) return <Link to={href} {...rest}>{children}</Link>;
  if (href.startsWith("#")) return <a href={href} {...rest}>{children}</a>;
  return (
    <a href={href} target="_blank" rel="noreferrer" {...rest}>
      {children}
    </a>
  );
}

export const mdxComponents = {
  // Markdown
  h2: (p) => <Heading as="h2" {...p} />,
  h3: (p) => <Heading as="h3" {...p} />,
  a: SmartLink,
  pre: MarkdownPre,
  table: ({ children, ...rest }) => (
    <div className="ag-table">
      <table {...rest}>{children}</table>
    </div>
  ),
  // Lesson blocks
  Intro,
  InShort,
  OnlyCode,
  LessonMap,
  RecipeIndex,
  SourceIndex,
  Player,
  Figure,
  Html,
  CodeTabs,
  CodeBlock,
  Callout,
  Note,
  DoDont,
  Do,
  Dont,
  Steps,
  Pill,
  Cite,
  SourceList,
  Recipe,
  ImageCalc,
  CacheCalc,
  AttentionWidget,
};
