import { Link } from "react-router";
import { Input, Spin } from "antd";

// All sources: a filter, the count, then a group per publisher with each source's link, check date and lessons.
const SourceIndexView = ({ loading, labels, totalLabel, onQueryChange, groups }) => {
  if (loading) return <Spin />;
  return (
    <div className="ag-source-index">
      <Input.Search allowClear placeholder={labels.filter} onChange={(e) => onQueryChange(e.target.value)} style={{ maxWidth: 420 }} />
      <p className="ag-source-index-count">{totalLabel}</p>
      {groups.map(({ publisher, sources }) => (
        <section key={publisher}>
          <h3>{publisher} <span className="ag-source-index-n">{sources.length}</span></h3>
          <ul>
            {sources.map((s) => (
              <li key={s.id}>
                <a href={s.url} target="_blank" rel="noopener noreferrer">{s.title}</a>
                <span className="ag-source-index-meta">{labels.checked} {s.checked}</span>
                <span className="ag-source-index-lessons">
                  {s.lessons.map((l) => <Link key={l.slug} to={`/learn/${l.slug}`}>{l.title}</Link>)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
};

export default SourceIndexView;
