import useSettings from "../../settings/model/hooks/useSettings.js";
import AuthProvider from "../../auth/controller/AuthProvider.jsx";
import AppLayout from "../../layout/controller/AppLayout.jsx";
import RootView from "../ui/RootView.jsx";

// The root route: antd follows the reader's settings; who is signed in is known everywhere; the page frame.
const Root = () => {
  const { mode, lang } = useSettings();
  return (
    <RootView mode={mode} lang={lang}>
      <AuthProvider>
        <AppLayout />
      </AuthProvider>
    </RootView>
  );
};

export default Root;
