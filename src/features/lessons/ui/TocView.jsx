import { Anchor } from "antd";

// "On this page": the lesson's sections. items: from tocItems(), or null when there are fewer than two headings.
const TocView = ({ items, title }) => {
  if (!items) return null;
  return (
    <aside className="ag-toc" aria-label={title}>
      <div className="ag-toc-title">{title}</div>
      <Anchor items={items} targetOffset={80} affix={false} />
    </aside>
  );
};

export default TocView;
