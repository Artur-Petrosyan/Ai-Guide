import useExamplesPage from "../model/hooks/useExamplesPage.js";
import ExamplesPageView from "../ui/ExamplesPageView.jsx";
import ExampleFile from "./ExampleFile.jsx";

// /examples/*
const ExamplesPage = () => {
  const { filePath, readmePath, ...props } = useExamplesPage();
  return (
    <ExamplesPageView
      {...props}
      fileView={filePath && <ExampleFile path={filePath} />}
      readmeView={readmePath && <ExampleFile path={readmePath} />}
    />
  );
};

export default ExamplesPage;
