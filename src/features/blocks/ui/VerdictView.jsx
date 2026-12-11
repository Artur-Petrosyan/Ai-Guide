// One column of <DoDont>: kind "do" or "dont", a title, the markdown list.
const VerdictView = ({ kind, title, children }) => (
  <div className={kind}>
    <h4>{title}</h4>
    {children}
  </div>
);

export default VerdictView;
