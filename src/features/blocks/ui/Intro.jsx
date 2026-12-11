// <Intro title="…">: the opening of a lesson — a one-line promise (the earlier handbook's chapter headline) and the
// lead paragraph.
const Intro = ({ title, children }) => (
  <div className="ag-intro">
    {title && <p className="ag-intro-title">{title}</p>}
    {children}
  </div>
);

export default Intro;
