import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { installErrorReporting } from "./lib/reports";
import { COPY_V2, SITE_TEXTURE } from "./lib/features";
import { initLook } from "./lib/look";
import { initGlass } from "./lib/glass";
import "./styles/theme.css";
// TEMPORARY (redesign step 2): old rules for pages not yet redesigned.
import "./styles/legacy.css";
import "./styles/app.css";
// Phase 18: the three preview looks (only with ?look= on a preview address).
import "./styles/looks.css";
import "./styles/launch.css";
import "./styles/glass.css";
import "./styles/black.css";
import "./styles/skyline.css";
import "./styles/garden.css";
import "./styles/world.css";
import "./styles/step-shapes.css";
import "./styles/step.css";
import "./styles/load.css";

// Phase 17: the look (design-system.md) and the voice (voice.md) being compared.
document.documentElement.setAttribute("data-texture", SITE_TEXTURE);
document.documentElement.setAttribute("data-copy", COPY_V2 ? "v2" : "v1");
initLook();
initGlass();

// S13: browser errors are reported first-party (lib/reports.ts).
installErrorReporting();

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
