import { useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { Grid } from "antd";
import useAuth from "../../../auth/model/hooks/useAuth.js";
import useSettings from "../../../settings/model/hooks/useSettings.js";
import useTexts from "../../../settings/model/hooks/useTexts.js";
import { TRACKS, lessonTitle } from "../../../lessons/model/data/tracks.js";

// The frame of every page: is the screen wide (side menu) or narrow (drawer), the lesson menu in the reader's
// language, which item is the current page, and the footer.
export default function useAppLayout() {
  const { lang, t, ta } = useTexts();
  const { agent } = useSettings();
  const { available } = useAuth();
  const screens = Grid.useBreakpoint();
  const wide = screens.lg !== false; // before the first measure, assume desktop
  const [drawerOpen, setDrawerOpen] = useState(false);
  const { pathname } = useLocation();
  const navigate = useNavigate();

  const groups = TRACKS.map((track) => ({
    key: track.id,
    label: track.title[lang],
    items: track.lessons.map((l) => ({ key: `/learn/${l.slug}`, label: lessonTitle(l, lang, agent) })),
  })).concat({
    key: "more",
    label: t("examples"),
    items: [
      { key: "/examples", label: t("examples"), icon: "code" },
      available && { key: "/community", label: ta("community"), icon: "team" },
    ].filter(Boolean),
  });

  return {
    wide,
    drawerOpen,
    onOpenDrawer: () => setDrawerOpen(true),
    onCloseDrawer: () => setDrawerOpen(false),
    groups,
    selectedKey: pathname.startsWith("/examples") ? "/examples" : pathname.startsWith("/community") ? "/community" : pathname,
    onMenuClick: (key) => {
      navigate(key);
      setDrawerOpen(false);
    },
    labels: { menu: t("menu"), footer: t("footer") },
  };
}
