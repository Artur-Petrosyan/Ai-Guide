import { Link } from "react-router";
import { Spin } from "antd";
import { RobotOutlined } from "@ant-design/icons";

// All recipes: a count, then each recipe with its lesson and a link to its section. code: the code block of each
// recipe, by its key (the controller makes them).
const RecipeIndexView = ({ loading, recipes, countLabel, fromLabel, code }) => {
  if (loading) return <Spin />;
  return (
    <div className="ag-recipe-index">
      <p className="ag-recipe-index-count">{countLabel}</p>
      {recipes.map((r) => (
        <section key={r.key} className="ag-recipe">
          <div className="ag-recipe-head">
            <RobotOutlined /> <b>{r.lesson}</b>
            <span>{fromLabel}: <Link to={r.href}>{r.section}</Link></span>
          </div>
          {code[r.key]}
        </section>
      ))}
    </div>
  );
};

export default RecipeIndexView;
