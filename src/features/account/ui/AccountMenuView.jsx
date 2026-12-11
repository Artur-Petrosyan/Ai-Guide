import { Button, Dropdown } from "antd";
import { UserOutlined } from "@ant-design/icons";

// "Sign in", or the signed-in user's menu; nothing when the site runs without the server.
const AccountMenuView = ({ mode, label, onSignIn, login, items, onItem }) => {
  if (mode === "hidden") return null;
  if (mode === "signIn") return <Button size="small" onClick={onSignIn}>{label}</Button>;
  return (
    <Dropdown trigger={["click"]} menu={{ items, onClick: ({ key }) => onItem(key) }}>
      <Button size="small" icon={<UserOutlined />}>{login}</Button>
    </Dropdown>
  );
};

export default AccountMenuView;
