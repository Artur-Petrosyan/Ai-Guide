import MarkdownBodyView from "../ui/MarkdownBodyView.jsx";
import MarkdownLinkView from "../ui/MarkdownLinkView.jsx";
import LessonImage from "./LessonImage.jsx";
import MarkdownCode from "./MarkdownCode.jsx";

const components = { pre: MarkdownCode, img: LessonImage, a: MarkdownLinkView };

// An author's lesson (or the editor's preview) rendered from Markdown.
const MarkdownView = ({ text }) => <MarkdownBodyView text={text} components={components} />;

export default MarkdownView;
