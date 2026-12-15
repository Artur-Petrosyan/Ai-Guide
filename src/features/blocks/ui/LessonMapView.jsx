import { Link } from "react-router";

// Every track and lesson of the site as cards.
// A lesson on the site is a link; a planned one is a dashed card with its status.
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
              </span>
            </>
          );
          return l.status === "planned" ? (
            <div key={l.slug} className="card soon">{body}</div>
          ) : (
            <Link key={l.slug} className="card" to={`/learn/${l.slug}`}>{body}</Link>
          );
        })}
      </div>
    </div>
  ));

export default LessonMapView;
