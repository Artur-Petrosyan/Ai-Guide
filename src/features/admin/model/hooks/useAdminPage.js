import { useCallback, useEffect, useState } from "react";
import { App, Form } from "antd";
import { api } from "../../../../shared/model/utils/apiClient.js";
import { formatServerDate } from "../../../../shared/model/utils/formatDate.js";
import useAuth from "../../../auth/model/hooks/useAuth.js";
import useTexts from "../../../settings/model/hooks/useTexts.js";

// The admin page: users (add, change the role, disable, a new temporary password — shown once) and all lessons
// (publish, unpublish). Every change reloads both lists.
export default function useAdminPage() {
  const { lang, ta, errorText } = useTexts();
  const { user: me } = useAuth();
  const { message } = App.useApp();
  const [users, setUsers] = useState(null);
  const [lessons, setLessons] = useState(null);
  const [error, setError] = useState(null);
  const [temp, setTemp] = useState(null); // { login, password } shown once
  const [form] = Form.useForm();

  const load = useCallback(() => {
    api("GET", "/users").then((d) => setUsers(d.users), (e) => setError(e.code));
    api("GET", "/lessons?scope=all").then((d) => setLessons(d.lessons), (e) => setError(e.code));
  }, []);
  useEffect(load, [load]);

  const call = async (fn) => {
    setError(null);
    try {
      await fn();
      load();
    } catch (e) {
      setError(e.code);
    }
  };

  return {
    ta,
    loginRule: { required: true, pattern: /^[a-z0-9._-]{3,32}$/, message: errorText("login_invalid") },
    me: me.login,
    users,
    lessons,
    error: error && errorText(error),
    temp,
    onCloseTemp: () => setTemp(null),
    form,
    lessonTitle: (l) => (lang === "ru" && l.titleRu) || l.titleEn,
    formatDate: (value) => formatServerDate(value, lang),
    onAddUser: (values) => call(async () => {
      const r = await api("POST", "/users", values);
      form.resetFields();
      setTemp({ login: r.user.login, password: r.temporaryPassword });
    }),
    onPatchUser: (u, body) => call(async () => {
      await api("PATCH", `/users/${u.id}`, body);
      message.success(ta("saved"));
    }),
    onResetPassword: (u) => call(async () => {
      const r = await api("POST", `/users/${u.id}/reset`, {});
      setTemp({ login: u.login, password: r.temporaryPassword });
    }),
    onLessonAction: (l, action) => call(async () => {
      await api("POST", `/lessons/${l.slug}/${action}`, {});
      message.success(ta(action === "publish" ? "published" : "draft"));
    }),
  };
}
