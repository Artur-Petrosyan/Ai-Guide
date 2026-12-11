import useMarkupContext from "../model/hooks/useMarkupContext.js";
import MarkupView from "../ui/MarkupView.jsx";

// <Figure tree={…} />: a static drawing (SVG or HTML) from a markup tree, in the reader's language and code language.
const Figure = ({ tree }) => {
  const context = useMarkupContext();
  return <MarkupView nodes={tree} {...context} />;
};

export default Figure;
