// An image in an author's lesson, or its caption in brackets when it can't be shown.
const LessonImageView = ({ mode, caption, title, src, alt, onError }) => {
  if (mode === "blocked") return <span className="ag-img-blocked" title={title}>[{caption}]</span>;
  if (mode === "failed") return <span className="ag-img-blocked">[{caption}]</span>;
  return <img src={src} alt={alt} loading="lazy" decoding="async" onError={onError} />;
};

export default LessonImageView;
