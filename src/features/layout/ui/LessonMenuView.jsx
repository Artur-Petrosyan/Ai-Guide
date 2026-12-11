import { Menu } from "antd";
import { CodeOutlined, TeamOutlined } from "@ant-design/icons";

const ICONS = { code: <CodeOutlined />, team: <TeamOutlined /> };

// The menu of tracks and lessons, then examples and community lessons (these two with an icon).
const LessonMenuView = ({ groups, selectedKey, onMenuClick }) => (
  <Menu
    mode="inline"
    items={groups.map((group) => ({
      type: "group",
      key: group.key,
      label: group.label,
      children: group.items.map((item) => ({
        key: item.key,
        label: (
          <span className="ag-menu-item">
            {item.icon && ICONS[item.icon]}
            <span>{item.label}</span>
          </span>
        ),
      })),
    }))}
    selectedKeys={[selectedKey]}
    onClick={({ key }) => onMenuClick(key)}
    style={{ borderInlineEnd: 0 }}
  />
);

export default LessonMenuView;
