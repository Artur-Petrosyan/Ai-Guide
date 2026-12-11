import useLessonMap from "../model/hooks/useLessonMap.js";
import LessonMapView from "../ui/LessonMapView.jsx";

// <LessonMap />: the map of all lessons.
const LessonMap = () => {
  const props = useLessonMap();
  return <LessonMapView {...props} />;
};

export default LessonMap;
