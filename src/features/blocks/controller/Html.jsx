import useMarkupContext from "../model/hooks/useMarkupContext.js";
import MarkupView from "../ui/MarkupView.jsx";

// <Html tree={…} />: any converted fragment that has no React component of its own (tables with nested markup,
// cards, charts…).
const Html = ({ tree }) => {
  const context = useMarkupContext();
  return <MarkupView nodes={tree} {...context} />;
};

export default Html;
