import PageAlertView from "../../../shared/ui/PageAlertView.jsx";
import PageSpinView from "../../../shared/ui/PageSpinView.jsx";
import MarkdownView from "../../community/controller/MarkdownView.jsx";
import useLessonEditor from "../model/hooks/useLessonEditor.js";
import EditorPageView from "../ui/EditorPageView.jsx";
import LessonImages from "./LessonImages.jsx";

// /studio/new and /studio/:slug
const EditorPage = () => {
  const { state, slug, bodies, insertAtCursor, ...props } = useLessonEditor();
  if (state === "loading") return <PageSpinView />;
  if (state === "failed") return <PageAlertView type="error" title={props.error} />;
  return (
    <EditorPageView
      {...props}
      previews={{ bodyEn: <MarkdownView text={bodies.bodyEn} />, bodyRu: <MarkdownView text={bodies.bodyRu} /> }}
      images={<LessonImages slug={slug} onInsert={insertAtCursor} />}
    />
  );
};

export default EditorPage;
