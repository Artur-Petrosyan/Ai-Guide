import useContextDemo from "../model/hooks/useContextDemo.js";
import ContextDemoView from "../ui/ContextDemoView.jsx";

// <ContextDemo />: one request in Claude Code, step by step, and what each step puts into the context window.
const ContextDemo = () => {
  const props = useContextDemo();
  return <ContextDemoView {...props} />;
};

export default ContextDemo;
