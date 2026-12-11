import useSettingsBar from "../model/hooks/useSettingsBar.js";
import SettingsBarView from "../ui/SettingsBarView.jsx";

const SettingsBar = ({ compact }) => {
  const props = useSettingsBar();
  return <SettingsBarView compact={compact} {...props} />;
};

export default SettingsBar;
