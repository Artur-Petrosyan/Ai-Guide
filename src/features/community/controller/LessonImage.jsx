import useLessonImage from "../model/hooks/useLessonImage.js";
import LessonImageView from "../ui/LessonImageView.jsx";

// What ![caption](src) renders as in an author's lesson.
const LessonImage = ({ src, alt }) => {
  const props = useLessonImage({ src, alt });
  return <LessonImageView {...props} />;
};

export default LessonImage;
