import { Link } from "react-router";

// A link in a lesson: /… stays in the site, #… scrolls the page, anything else opens in a new tab.
const SmartLinkView = ({ href = "", children, ...rest }) => {
  if (href.startsWith("/")) return <Link to={href} {...rest}>{children}</Link>;
  if (href.startsWith("#")) return <a href={href} {...rest}>{children}</a>;
  return (
    <a href={href} target="_blank" rel="noreferrer" {...rest}>
      {children}
    </a>
  );
};

export default SmartLinkView;
