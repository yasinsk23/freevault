import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, HashRouter } from "react-router-dom";

import "@fontsource-variable/inter";
import "@fontsource-variable/sora";
import "@fontsource-variable/jetbrains-mono";
import App from "./App";
import {
  installDesktopLinkHandling,
  installDesktopNavigation,
  isDesktopShell,
} from "./services/desktop";
import { registerServiceWorker } from "./services/pwa";
import { applyTheme, getStoredTheme } from "./services/theme";
import "./styles.css";

applyTheme(getStoredTheme());

const desktop = isDesktopShell();
const Router = desktop ? HashRouter : BrowserRouter;

if (desktop) {
  document.documentElement.dataset.shell = "desktop";
  installDesktopLinkHandling();
  installDesktopNavigation();
} else {
  registerServiceWorker();
}

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <Router>
      <App />
    </Router>
  </StrictMode>,
);
