import CodeBlock from "../../code/controller/CodeBlock.jsx";
import useExampleFile from "../model/hooks/useExampleFile.js";
import ExampleFileView from "../ui/ExampleFileView.jsx";

// An example file shown with highlighting.
const ExampleFile = ({ path }) => {
  const props = useExampleFile({ path });
  return <ExampleFileView {...props} code={<CodeBlock text={props.text} file={path} />} />;
};

export default ExampleFile;
