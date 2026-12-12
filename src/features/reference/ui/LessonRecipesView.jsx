import { Link } from "react-router";
import { CheckCircleFilled, CopyOutlined, DownOutlined, RobotOutlined, SafetyCertificateOutlined, UpOutlined } from "@ant-design/icons";

// One recipe row: its title, whether it was checked, copy / show / go to its section; the text when shown.
const RowView = ({ r, labels, code, copyLabel, sectionLabel }) => (
  <div className="ag-lrec-row">
    <div className="ag-lrec-row-head">
      <b className="ag-lrec-name">{r.title}</b>
      {r.check && !r.check.stale && (
        <span className="ag-lrec-checked"><CheckCircleFilled /> {labels.checked} · {r.check.date}</span>
      )}
      {r.check?.stale && <span className="ag-lrec-stale">{labels.stale}</span>}
    </div>
    <div className="ag-lrec-actions">
      <button type="button" className="ag-lrec-btn ag-lrec-primary" onClick={r.onCopy}>
        <CopyOutlined /> {r.copied ? labels.copied : copyLabel}
      </button>
      <button type="button" className="ag-lrec-btn" onClick={r.onToggle} aria-expanded={r.open}>
        {r.open ? <UpOutlined /> : <DownOutlined />} {r.open ? labels.hide : labels.show}
      </button>
      {sectionLabel && <a className="ag-lrec-link" href={r.href}>{sectionLabel} ↓</a>}
    </div>
    {r.open && <div className="ag-lrec-text">{code}</div>}
  </div>
);

// The card at the top of a lesson: the lesson's recipe for Claude (and the review recipe made from it).
// code: the code block of each recipe, by key (the controller makes them).
const LessonRecipesView = ({ labels, recipes, review, code }) => {
  if (!recipes.length) return null;
  return (
    <section className="ag-lrec" aria-label={labels.title}>
      <div className="ag-lrec-head">
        <RobotOutlined className="ag-lrec-icon" />
        <div>
          <div className="ag-lrec-title">{labels.title}</div>
          <div className="ag-lrec-hint">{labels.hint}</div>
        </div>
      </div>
      {recipes.map((r) => (
        <RowView key={r.key} r={r} labels={labels} code={code[r.key]} copyLabel={labels.copy} sectionLabel={labels.section} />
      ))}
      {review && (
        <div className="ag-lrec-review">
          <div className="ag-lrec-row-head">
            <SafetyCertificateOutlined className="ag-lrec-review-icon" />
            <b>{labels.review}</b>
            <span className="ag-lrec-hint">{review.title}: {labels.reviewHint}</span>
          </div>
          <div className="ag-lrec-actions">
            <button type="button" className="ag-lrec-btn" onClick={review.onCopy}>
              <CopyOutlined /> {review.copied ? labels.copied : labels.reviewCopy}
            </button>
            <button type="button" className="ag-lrec-btn" onClick={review.onToggle} aria-expanded={review.open}>
              {review.open ? <UpOutlined /> : <DownOutlined />} {review.open ? labels.hide : labels.show}
            </button>
            <Link className="ag-lrec-link" to="/learn/review-recipes">{labels.reviewAll} →</Link>
          </div>
          {review.open && <div className="ag-lrec-text">{code[review.key]}</div>}
        </div>
      )}
    </section>
  );
};

export default LessonRecipesView;
