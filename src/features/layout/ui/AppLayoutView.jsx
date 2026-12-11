import { ScrollRestoration } from "react-router";
import { Button, Drawer, Layout } from "antd";
import { MenuOutlined } from "@ant-design/icons";
import BrandView from "./BrandView.jsx";
import LessonMenuView from "./LessonMenuView.jsx";

const { Header, Sider, Content, Footer } = Layout;

// The frame of every page: header (brand, search, settings, account), side menu on wide screens or a drawer on
// narrow ones, the page itself and the footer. search, settings, settingsCompact, account, page: the elements to
// put in those places.
const AppLayoutView = ({ wide, drawerOpen, onOpenDrawer, onCloseDrawer, groups, selectedKey, onMenuClick, labels, search, settings, settingsCompact, account, page }) => {
  const menu = <LessonMenuView groups={groups} selectedKey={selectedKey} onMenuClick={onMenuClick} />;
  return (
    <Layout style={{ minHeight: "100vh" }}>
      <Header className="ag-header">
        {!wide && <Button type="text" icon={<MenuOutlined />} onClick={onOpenDrawer} aria-label={labels.menu} />}
        <BrandView />
        <div className="ag-header-search">{search}</div>
        {wide && settings}
        {account}
      </Header>
      <Layout>
        {wide && (
          <Sider width={300} className="ag-sider">
            {menu}
          </Sider>
        )}
        <Layout>
          <Content className="ag-content">{page}</Content>
          <Footer className="ag-footer">{labels.footer}</Footer>
        </Layout>
      </Layout>
      <Drawer open={drawerOpen} onClose={onCloseDrawer} placement="left" size={300} title={labels.menu} styles={{ body: { padding: 8 } }}>
        <div className="ag-drawer-settings">{settingsCompact}</div>
        {menu}
      </Drawer>
      <ScrollRestoration />
    </Layout>
  );
};

export default AppLayoutView;
