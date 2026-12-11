// A link in an author's lesson: one to another site opens in a new tab, and passes no referrer and no ranking.
const MarkdownLinkView = ({ node, children, ...props }) => {
  const external = /^https?:\/\//.test(props.href || "");
  return <a {...props} {...(external ? { target: "_blank", rel: "noopener noreferrer nofollow" } : {})}>{children}</a>;
};

export default MarkdownLinkView;
