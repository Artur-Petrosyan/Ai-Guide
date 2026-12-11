import { Link } from "react-router";

// Every track and lesson of the site as cards (it replaces the handbook's generated chapter plan).
// A lesson on the site is a link; one still being moved or planned is a dashed card with its status.
const LessonMapView = ({ tracks }) =>
  tracks.map((track) => (
    <div key={track.id} className="ag-lesson-map">
      <h4>{track.title}</h4>
      <div className="cards">
        {track.lessons.map((l) => {
          const body = (
            <>
              <b>{l.title}</b>
              {l.summary && <p>{l.summary}</p>}
              <span className="ag-lesson-map-tags">
                {l.statusLabel && <span className="pill">{l.statusLabel}</span>}
                {l.courseLabel && <span className="pill">{l.courseLabel}</span>}
              </span>
            </>
          );
          return l.status === "planned" ? (
            <div key={l.slug} className="card soon">{body}</div>
          ) : (
            <Link key={l.slug} className={l.status === "ready" ? "card" : "card soon"} to={`/learn/${l.slug}`}>{body}</Link>
          );
        })}
      </div>
    </div>
  ));

export default LessonMapView;
