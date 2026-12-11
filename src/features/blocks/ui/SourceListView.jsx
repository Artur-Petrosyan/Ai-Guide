// The lesson's source list: title (a link), publisher, the date it was checked.
const SourceListView = ({ items, labels }) => (
  <ul className="src">
    {items.map(({ id, source }) => {
      if (!source) return <li key={id}>{labels.missing}: {id}</li>;
      return (
        <li key={id}>
          <a href={source.url} target="_blank" rel="noreferrer">{source.title}</a> — {source.publisher}
          <span className="note"> · {labels.checked} {source.checked}</span>
        </li>
      );
    })}
  </ul>
);

export default SourceListView;
