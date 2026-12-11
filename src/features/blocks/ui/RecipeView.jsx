import { RobotOutlined } from "@ant-design/icons";

// A recipe for Claude: the heading with the hint, then the prompt (a code block).
const RecipeView = ({ labels, children }) => (
  <div className="ag-recipe">
    <div className="ag-recipe-head">
      <RobotOutlined /> <b>{labels.title}</b> <span>{labels.hint}</span>
    </div>
    {children}
  </div>
);

export default RecipeView;
