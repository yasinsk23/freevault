import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, HashRouter } from "react-router-dom";

import App from "./App";
import {
  installDesktopLinkHandling,
  installDesktopNavigation,
  isDesktopShell,
} from "./services/desktop";
import "./styles.css";

const desktop = isDesktopShell();
const Router = desktop ? HashRouter : BrowserRouter;

if (desktop) {
  document.documentElement.dataset.shell = "desktop";
  installDesktopLinkHandling();
  installDesktopNavigation();
}

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <Router>
      <App />
    </Router>
  </StrictMode>,
);
