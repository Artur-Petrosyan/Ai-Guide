import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router";
import { App, Form } from "antd";
import { api } from "../../../../shared/model/utils/apiClient.js";
import useAuth from "../../../auth/model/hooks/useAuth.js";
import useTexts from "../../../settings/model/hooks/useTexts.js";
import { insertBlock } from "../utils/insertBlock.js";
import { LESSON_STARTER } from "../utils/lessonStarter.js";

// /studio/new and /studio/:slug — a lesson in Markdown, EN and RU: load, save, send for review, publish and
// unpublish (admins), delete; where the cursor is in each text, so an uploaded image goes there.
export default function useLessonEditor() {
  const { ta, errorText } = useTexts();
  const { user } = useAuth();
  const { message } = App.useApp();
  const { slug } = useParams();
  const isNew = !slug;
  const navigate = useNavigate();
  const [form] = Form.useForm();
  const [lesson, setLesson] = useState(isNew ? { status: "draft" } : null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const bodyEn = Form.useWatch("bodyEn", form);
  const bodyRu = Form.useWatch("bodyRu", form);
  const [tab, setTab] = useState("en");
  const cursor = useRef({}); // the last selection in each text: an image goes there

  useEffect(() => {
    if (isNew) return;
    api("GET", `/lessons/${slug}`).then(({ lesson: l }) => {
      setLesson(l);
      form.setFieldsValue({ titleEn: l.titleEn, titleRu: l.titleRu, bodyEn: l.bodyEn, bodyRu: l.bodyRu });
    }, (e) => setError(e.code));
  }, [slug, isNew, form]);

  async function run(action) {
    setBusy(true);
    setError(null);
    try {
      return await action();
    } catch (e) {
      setError(e.code);
      return null;
    } finally {
      setBusy(false);
    }
  }

  const isAdmin = user.role === "admin";
  return {
    ta,
    rules: {
      slug: { required: true, pattern: /^[a-z0-9][a-z0-9-]{1,58}[a-z0-9]$/, message: errorText("slug_invalid") },
      titleEn: { required: true, message: errorText("titleEn_required") },
      bodyEn: { required: true, message: errorText("bodyEn_required") },
    },
    state: !lesson && !error ? "loading" : !lesson ? "failed" : "ready",
    error: error && errorText(error),
    isNew,
    slug: isNew ? null : slug,
    lessonTitle: lesson?.titleEn,
    status: lesson?.status,
    statusLabel: lesson ? ta(lesson.status) : null,
    isAdmin,
    canDelete: !isNew && (isAdmin || lesson?.status !== "published"),
    form,
    initialValues: isNew ? { bodyEn: LESSON_STARTER, bodyRu: "" } : undefined,
    bodies: { bodyEn, bodyRu },
    tab,
    onTabChange: setTab,
    busy,
    onSelectText: (field, e) => {
      cursor.current[field] = [e.target.selectionStart, e.target.selectionEnd];
    },
    // an image's Markdown, on a line of its own, where the cursor was in the open language (or at the end)
    insertAtCursor: (block) => {
      const field = tab === "ru" ? "bodyRu" : "bodyEn";
      const next = insertBlock(form.getFieldValue(field) || "", cursor.current[field], block);
      form.setFieldValue(field, next.value);
      cursor.current[field] = next.cursor;
    },
    onBack: () => navigate("/studio"),
    onSave: (values) => run(async () => {
      if (isNew) {
        const { lesson: l } = await api("POST", "/lessons", values);
        message.success(ta("saved"));
        navigate(`/studio/${l.slug}`, { replace: true });
      } else {
        const { slug: _, ...fields } = values;
        const { lesson: l } = await api("PUT", `/lessons/${slug}`, fields);
        setLesson(l);
        message.success(ta("saved"));
      }
    }),
    onAction: (name, done) => run(async () => {
      const { lesson: l } = await api("POST", `/lessons/${slug}/${name}`, {});
      setLesson((old) => ({ ...old, ...l }));
      message.success(ta(done));
    }),
    onDelete: () => run(async () => {
      await api("DELETE", `/lessons/${slug}`);
      message.success(ta("deleted"));
      navigate("/studio", { replace: true });
    }),
  };
}
