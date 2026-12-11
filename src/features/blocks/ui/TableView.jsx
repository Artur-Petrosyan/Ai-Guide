// A markdown table in a lesson, in a box that scrolls sideways on a phone.
const TableView = ({ children, ...rest }) => (
  <div className="ag-table">
    <table {...rest}>{children}</table>
  </div>
);

export default TableView;
