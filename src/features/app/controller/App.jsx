import { RouterProvider } from "react-router/dom";
import SettingsProvider from "../../settings/controller/SettingsProvider.jsx";
import router from "./router.jsx";

// The whole site: the reader's settings around the router.
const App = () => (
  <SettingsProvider>
    <RouterProvider router={router} />
  </SettingsProvider>
);

export default App;
