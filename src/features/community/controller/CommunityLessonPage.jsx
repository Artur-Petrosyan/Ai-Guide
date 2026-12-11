import PageAlertView from "../../../shared/ui/PageAlertView.jsx";
import PageSpinView from "../../../shared/ui/PageSpinView.jsx";
import useCommunityLesson from "../model/hooks/useCommunityLesson.js";
import CommunityLessonView from "../ui/CommunityLessonView.jsx";
import MarkdownView from "./MarkdownView.jsx";

// /community/:slug
const CommunityLessonPage = () => {
  const { state, message, text, ...props } = useCommunityLesson();
  if (state === "noServer") return <PageAlertView title={message} />;
  if (state === "failed") return <PageAlertView type="error" title={message} />;
  if (state === "loading") return <PageSpinView />;
  return <CommunityLessonView {...props} body={<MarkdownView text={text} />} />;
};

export default CommunityLessonPage;
