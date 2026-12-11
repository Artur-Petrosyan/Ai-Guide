import { lazy, Suspense } from "react";
import { createBrowserRouter } from "react-router";
import PageSpinView from "../../../shared/ui/PageSpinView.jsx";
import RequireUser from "../../account/controller/RequireUser.jsx";
import ExamplesPage from "../../examples/controller/ExamplesPage.jsx";
import HomePage from "../../lessons/controller/HomePage.jsx";
import LessonPage from "../../lessons/controller/LessonPage.jsx";
import NotFound from "../../lessons/controller/NotFound.jsx";
import Root from "./Root.jsx";

// Sign-in, studio, admin and community pages load only when opened (they bring react-markdown along).
const lazyPage = (load) => {
  const Page = lazy(load);
  return (props) => (
    <Suspense fallback={<PageSpinView />}>
      <Page {...props} />
    </Suspense>
  );
};
const SignInPage = lazyPage(() => import("../../account/controller/SignInPage.jsx"));
const AccountPage = lazyPage(() => import("../../account/controller/AccountPage.jsx"));
const StudioPage = lazyPage(() => import("../../studio/controller/StudioPage.jsx"));
const EditorPage = lazyPage(() => import("../../studio/controller/EditorPage.jsx"));
const AdminPage = lazyPage(() => import("../../admin/controller/AdminPage.jsx"));
const CommunityListPage = lazyPage(() => import("../../community/controller/CommunityListPage.jsx"));
const CommunityLessonPage = lazyPage(() => import("../../community/controller/CommunityLessonPage.jsx"));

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

export default router;
