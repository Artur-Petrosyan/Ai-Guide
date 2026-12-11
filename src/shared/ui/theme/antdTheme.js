import { theme } from "antd";

// Indigo Study: calm, clearly a place to learn. The same values feed antd and the CSS variables
// that lesson figures and animations use (see global.css).
export const palette = {
  primary: "#4F46E5", // indigo — links, buttons, the current step
  accent: "#0EA5E9", // sky — diagrams, context bars
  note: "#F59E0B", // amber — tips and warnings
  do: "#16A34A", // green — “do”
  dont: "#DC2626", // red — “don’t”
  light: { bg: "#F8FAFC", surface: "#FFFFFF", text: "#0F172A", muted: "#475569", border: "#E2E8F0", code: "#F1F5F9" },
  dark: { bg: "#0B1020", surface: "#121933", text: "#E2E8F0", muted: "#94A3B8", border: "#253055", code: "#0F1630" },
};

export const FONT_SANS =
  'Inter, "Segoe UI", system-ui, -apple-system, "Helvetica Neue", Arial, "Noto Sans", sans-serif';
export const FONT_MONO = '"JetBrains Mono", "Cascadia Code", Consolas, "SFMono-Regular", Menlo, monospace';

export function antdTheme(mode) {
  const c = palette[mode];
  return {
    algorithm: mode === "dark" ? theme.darkAlgorithm : theme.defaultAlgorithm,
    token: {
      // a lighter indigo on dark backgrounds keeps outlined buttons and links readable
      colorPrimary: mode === "dark" ? "#6366F1" : palette.primary,
      colorLink: mode === "dark" ? "#A5B4FC" : palette.primary,
      colorInfo: palette.accent,
      colorSuccess: palette.do,
      colorWarning: palette.note,
      colorError: palette.dont,
      colorBgLayout: c.bg,
      colorBgContainer: c.surface,
      colorBgElevated: c.surface, // drawers and popovers match the header and sidebar
      colorText: c.text,
      colorTextSecondary: c.muted,
      colorBorderSecondary: c.border,
      borderRadius: 10,
      fontFamily: FONT_SANS,
      fontFamilyCode: FONT_MONO,
      fontSize: 16,
    },
    components: {
      Layout: { headerBg: c.surface, siderBg: c.surface, bodyBg: c.bg, headerPadding: "0 20px", headerHeight: 60 },
      Menu: {
        itemBorderRadius: 8,
        groupTitleFontSize: 12,
        // the current lesson must stay readable in both themes
        itemSelectedColor: mode === "dark" ? "#E0E7FF" : palette.primary,
        itemSelectedBg: mode === "dark" ? "rgba(129, 140, 248, 0.22)" : "#EEF2FF",
      },
    },
  };
}
