// Everything a lesson file can use without importing it: plain Markdown elements, and the lesson blocks.
// Lessons name blocks (<Player>, <Cite>…); this map says which component each name is.
import CodeBlock from "../../code/controller/CodeBlock.jsx";
import CodeTabs from "../../code/controller/CodeTabs.jsx";
import MarkdownPre from "../../code/controller/MarkdownPre.jsx";
import RecipeIndex from "../../reference/controller/RecipeIndex.jsx";
import SourceIndex from "../../reference/controller/SourceIndex.jsx";
import AttentionWidget from "../../widgets/controller/AttentionWidget.jsx";
import CacheCalc from "../../widgets/controller/CacheCalc.jsx";
import ContextDemo from "../../widgets/controller/ContextDemo.jsx";
import ImageCalc from "../../widgets/controller/ImageCalc.jsx";
import Callout from "../ui/Callout.jsx";
import DoDont from "../ui/DoDont.jsx";
import HeadingView from "../ui/HeadingView.jsx";
import Intro from "../ui/Intro.jsx";
import Note from "../ui/Note.jsx";
import Pill from "../ui/Pill.jsx";
import SmartLinkView from "../ui/SmartLinkView.jsx";
import Steps from "../ui/Steps.jsx";
import TableView from "../ui/TableView.jsx";
import Cite from "./Cite.jsx";
import Do from "./Do.jsx";
import Dont from "./Dont.jsx";
import Figure from "./Figure.jsx";
import Html from "./Html.jsx";
import InShort from "./InShort.jsx";
import LessonMap from "./LessonMap.jsx";
import OnlyAgent from "./OnlyAgent.jsx";
import OnlyCode from "./OnlyCode.jsx";
import Player from "./Player.jsx";
import Recipe from "./Recipe.jsx";
import SourceList from "./SourceList.jsx";

const mdxComponents = {
  // Markdown
  h2: (p) => <HeadingView as="h2" {...p} />,
  h3: (p) => <HeadingView as="h3" {...p} />,
  a: SmartLinkView,
  pre: MarkdownPre,
  table: TableView,
  // Lesson blocks
  Intro,
  InShort,
  OnlyAgent,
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
  ContextDemo,
  AttentionWidget,
};

export default mdxComponents;
