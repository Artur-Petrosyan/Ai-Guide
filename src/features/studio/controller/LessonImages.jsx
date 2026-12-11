import useLessonImages from "../model/hooks/useLessonImages.js";
import LessonImagesView from "../ui/LessonImagesView.jsx";

// The images of a lesson in the editor. onInsert(markdown): puts an image into the text.
const LessonImages = ({ slug, onInsert }) => {
  const props = useLessonImages({ slug, onInsert });
  return <LessonImagesView {...props} />;
};

export default LessonImages;
