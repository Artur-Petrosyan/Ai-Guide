import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./features/app/controller/App.jsx";
// Site-wide styles, after the components (whose own styles, such as code.css, come first — the order matters).
import "./shared/ui/theme/global.css";
import "./features/blocks/ui/blocks.css";
import "./features/layout/ui/layout.css";

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
