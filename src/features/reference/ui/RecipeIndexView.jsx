import { Link } from "react-router";
import { Spin } from "antd";
import { CheckCircleFilled, RobotOutlined } from "@ant-design/icons";

// How one recipe was checked: a mark with the date, then how, the result and what was not checked; a plain line when
// it wasn't, or when its text changed after the check.
const RecipeCheckView = ({ check, labels }) => {
  if (!check) return <p className="ag-recipe-check ag-recipe-check-none">{labels.unchecked}</p>;
  if (check.stale) return <p className="ag-recipe-check ag-recipe-check-none">{labels.stale} ({check.date})</p>;
  return (
    <div className="ag-recipe-check">
      <p className="ag-recipe-check-mark">
        <CheckCircleFilled /> <b>{labels.checked}</b> <span>{check.date}</span>
      </p>
      <dl>
        <dt>{labels.how}</dt>
        <dd>{check.how}</dd>
        <dt>{labels.result}</dt>
        <dd>{check.result}</dd>
        {check.limits && (
          <>
            <dt>{labels.limits}</dt>
            <dd>{check.limits}</dd>
          </>
        )}
      </dl>
    </div>
  );
};

// All recipes: a count, then each recipe with its lesson, a link to its section and how it was checked. code: the code
// block of each recipe, by its key (the controller makes them).
const RecipeIndexView = ({ loading, recipes, labels, countLabel, code }) => {
  if (loading) return <Spin />;
  return (
    <div className="ag-recipe-index">
      <p className="ag-recipe-index-count">{countLabel}</p>
      {recipes.map((r) => (
        <section key={r.key} className="ag-recipe">
          <div className="ag-recipe-head">
            <RobotOutlined /> <b>{r.title || r.lesson}</b>
            <span>{labels.from}: <Link to={r.href}>{r.section}</Link></span>
          </div>
          <RecipeCheckView check={r.check} labels={labels} />
          {code[r.key]}
        </section>
      ))}
    </div>
  );
};

export default RecipeIndexView;
