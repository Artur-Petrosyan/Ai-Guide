// A lesson heading (h2, h3) with a "#" link to itself.
const HeadingView = ({ as: Tag, id, children, ...rest }) => (
  <Tag id={id} {...rest}>
    {children}
    {id && (
      <a className="ag-anchor" href={`#${id}`} aria-label="Link to this section">
        #
      </a>
    )}
  </Tag>
);

export default HeadingView;
