import { Link } from "react-router";
import { useSettings } from "../../app/settings.jsx";
import { TRACKS } from "../../content/tracks.js";
import { t } from "../../i18n/ui.js";

const PART = { en: "course part", ru: "часть курса" };

// Every track and lesson of the site as cards (it replaces the handbook's generated chapter plan).
// A lesson on the site is a link; one still being moved or planned is a dashed card with its status.
export function LessonMap() {
  const { lang } = useSettings();
  return TRACKS.map((track) => (
    <div key={track.id} className="ag-lesson-map">
      <h4>{track.title[lang] || track.title.en}</h4>
      <div className="cards">
        {track.lessons.map((l) => {
          const body = (
            <>
              <b>{l.title[lang] || l.title.en}</b>
              {l.summary && <p>{l.summary[lang] || l.summary.en}</p>}
              <span className="ag-lesson-map-tags">
                {l.status !== "ready" && <span className="pill">{t(lang, l.status)}</span>}
                {l.course && <span className="pill">{`${PART[lang] || PART.en} ${l.course}`}</span>}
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
}
