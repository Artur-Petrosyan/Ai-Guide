import { lazy, StrictMode, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter } from "react-router";
import { RouterProvider } from "react-router/dom";
import { App as AntApp, ConfigProvider, Spin } from "antd";
import enUS from "antd/locale/en_US";
import ruRU from "antd/locale/ru_RU";
import { SettingsProvider, useSettings } from "./app/settings.jsx";
import { AuthProvider } from "./app/auth.jsx";
import { RequireUser } from "./pages/account/RequireUser.jsx";
import { antdTheme } from "./theme/tokens.js";
import { AppLayout } from "./layout/AppLayout.jsx";
import { HomePage } from "./pages/HomePage.jsx";
import { LessonPage } from "./pages/LessonPage.jsx";
import ExamplesPage from "./pages/ExamplesPage.jsx";
import { NotFound } from "./pages/NotFound.jsx";
import "./theme/global.css";
import "./components/blocks/blocks.css";
import "./layout/layout.css";

// Sign-in, studio, admin and community pages load only when opened (they bring react-markdown along).
const page = (load, name) => {
  const Page = lazy(() => load().then((m) => ({ default: m[name] })));
  return (props) => (
    <Suspense fallback={<Spin style={{ display: "block", margin: "64px auto" }} />}>
      <Page {...props} />
    </Suspense>
  );
};
const SignInPage = page(() => import("./pages/account/SignInPage.jsx"), "SignInPage");
const AccountPage = page(() => import("./pages/account/AccountPage.jsx"), "AccountPage");
const StudioPage = page(() => import("./pages/account/StudioPage.jsx"), "StudioPage");
const EditorPage = page(() => import("./pages/account/EditorPage.jsx"), "EditorPage");
const AdminPage = page(() => import("./pages/account/AdminPage.jsx"), "AdminPage");
const CommunityListPage = page(() => import("./pages/account/CommunityPages.jsx"), "CommunityListPage");
const CommunityLessonPage = page(() => import("./pages/account/CommunityPages.jsx"), "CommunityLessonPage");

// antd theme and locale follow the reader's settings
function Root() {
  const { mode, lang } = useSettings();
  return (
    <ConfigProvider theme={antdTheme(mode)} locale={lang === "ru" ? ruRU : enUS}>
      <AntApp>
        <AuthProvider>
          <AppLayout />
        </AuthProvider>
      </AntApp>
    </ConfigProvider>
  );
}

// Data router, created once outside React (reactrouter.com, Data Mode → Installation)
const router = createBrowserRouter([
  {
    path: "/",
    element: <Root />,
    children: [
      { index: true, element: <HomePage /> },
      { path: "learn/:slug", element: <LessonPage /> },
      { path: "examples/*", element: <ExamplesPage /> },
      { path: "signin", element: <SignInPage /> },
      { path: "account", element: <RequireUser allowTemporary><AccountPage /></RequireUser> },
      { path: "studio", element: <RequireUser><StudioPage /></RequireUser> },
      { path: "studio/new", element: <RequireUser><EditorPage /></RequireUser> },
      { path: "studio/:slug", element: <RequireUser><EditorPage /></RequireUser> },
      { path: "admin", element: <RequireUser role="admin"><AdminPage /></RequireUser> },
      { path: "community", element: <CommunityListPage /> },
      { path: "community/:slug", element: <CommunityLessonPage /> },
      { path: "*", element: <NotFound /> },
    ],
  },
]);

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <SettingsProvider>
      <RouterProvider router={router} />
    </SettingsProvider>
  </StrictMode>,
);
