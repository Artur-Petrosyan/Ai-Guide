import { useMemo, useState } from "react";
import { Link, Outlet, ScrollRestoration, useLocation, useNavigate } from "react-router";
import { Button, Drawer, Dropdown, Grid, Layout, Menu, Segmented, Space, Tooltip } from "antd";
import { CodeOutlined, MenuOutlined, MoonOutlined, ReadOutlined, SunOutlined, TeamOutlined, UserOutlined } from "@ant-design/icons";
import { useSettings } from "../app/settings.jsx";
import { useAuth } from "../app/auth.jsx";
import { ta } from "../i18n/accountUi.js";
import { t } from "../i18n/ui.js";
import { TRACKS } from "../content/tracks.js";
import { SiteSearch } from "./SiteSearch.jsx";
import { StatusDot } from "./StatusDot.jsx";

const { Header, Sider, Content, Footer } = Layout;

function Brand() {
  return (
    <Link to="/" className="ag-brand" aria-label="AI Guide — home">
      <ReadOutlined />
      <span>AI Guide</span>
    </Link>
  );
}

function Settings({ compact }) {
  const { lang, setLang, code, setCode, mode, setMode } = useSettings();
  return (
    <Space size="small" wrap={compact}>
      <Segmented
        size="small"
        value={lang}
        onChange={setLang}
        options={[{ label: "EN", value: "en" }, { label: "RU", value: "ru" }]}
        aria-label={t(lang, "language")}
      />
      <Segmented
        size="small"
        value={code}
        onChange={setCode}
        options={[{ label: "Python", value: "py" }, { label: "JS", value: "js" }]}
        aria-label={t(lang, "code")}
      />
      <Tooltip title={t(lang, mode === "dark" ? "light" : "dark")}>
        <Button
          size="small"
          shape="circle"
          icon={mode === "dark" ? <SunOutlined /> : <MoonOutlined />}
          onClick={() => setMode(mode === "dark" ? "light" : "dark")}
          aria-label={t(lang, "theme")}
        />
      </Tooltip>
    </Space>
  );
}

// Sign in, or the signed-in user's menu. Hidden when the site runs without the server.
function AccountButton() {
  const { lang } = useSettings();
  const { available, user, signOut } = useAuth();
  const navigate = useNavigate();
  if (!available) return null;
  if (!user) return <Button size="small" onClick={() => navigate("/signin")}>{ta(lang, "signIn")}</Button>;
  const items = [
    !user.mustChangePassword && { key: "/studio", label: ta(lang, "studio") },
    !user.mustChangePassword && user.role === "admin" && { key: "/admin", label: ta(lang, "admin") },
    { key: "/account", label: ta(lang, "account") },
    { type: "divider" },
    { key: "signout", label: ta(lang, "signOut") },
  ].filter(Boolean);
  return (
    <Dropdown trigger={["click"]} menu={{ items, onClick: async ({ key }) => {
      if (key === "signout") {
        await signOut();
        navigate("/");
      } else navigate(key);
    } }}>
      <Button size="small" icon={<UserOutlined />}>{user.login}</Button>
    </Dropdown>
  );
}

export function AppLayout() {
  const { lang } = useSettings();
  const { available } = useAuth();
  const screens = Grid.useBreakpoint();
  const wide = screens.lg !== false; // before the first measure, assume desktop
  const [drawer, setDrawer] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const items = useMemo(
    () =>
      TRACKS.map((track) => ({
        type: "group",
        key: track.id,
        label: track.title[lang],
        children: track.lessons.map((l) => ({
          key: `/learn/${l.slug}`,
          label: (
            <span className="ag-menu-item">
              <StatusDot status={l.status} />
              <span>{l.title[lang]}</span>
            </span>
          ),
        })),
      })).concat({
        type: "group",
        key: "more",
        label: t(lang, "examples"),
        children: [
          { key: "/examples", label: <span className="ag-menu-item"><CodeOutlined /><span>{t(lang, "examples")}</span></span> },
          available && { key: "/community", label: <span className="ag-menu-item"><TeamOutlined /><span>{ta(lang, "community")}</span></span> },
        ].filter(Boolean),
      }),
    [lang, available],
  );

  const menu = (
    <Menu
      mode="inline"
      items={items}
      selectedKeys={[location.pathname.startsWith("/examples") ? "/examples" : location.pathname.startsWith("/community") ? "/community" : location.pathname]}
      onClick={({ key }) => {
        navigate(key);
        setDrawer(false);
      }}
      style={{ borderInlineEnd: 0 }}
    />
  );

  return (
    <Layout style={{ minHeight: "100vh" }}>
      <Header className="ag-header">
        {!wide && (
          <Button type="text" icon={<MenuOutlined />} onClick={() => setDrawer(true)} aria-label={t(lang, "menu")} />
        )}
        <Brand />
        <div className="ag-header-search">
          <SiteSearch lang={lang} community={available === true} onPick={(to) => navigate(to)} />
        </div>
        {wide && <Settings />}
        <AccountButton />
      </Header>
      <Layout>
        {wide && (
          <Sider width={300} className="ag-sider">
            {menu}
          </Sider>
        )}
        <Layout>
          <Content className="ag-content">
            <Outlet />
          </Content>
          <Footer className="ag-footer">{t(lang, "footer")}</Footer>
        </Layout>
      </Layout>
      <Drawer
        open={drawer}
        onClose={() => setDrawer(false)}
        placement="left"
        size={300}
        title={t(lang, "menu")}
        styles={{ body: { padding: 8 } }}
      >
        <div className="ag-drawer-settings">
          <Settings compact />
        </div>
        {menu}
      </Drawer>
      <ScrollRestoration />
    </Layout>
  );
}
