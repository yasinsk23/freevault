import { Route, Routes, useLocation } from "react-router-dom";

import ErrorBoundary from "./components/ErrorBoundary";
import Footer from "./components/Footer";
import Navbar from "./components/Navbar";
import PwaPrompts from "./components/PwaPrompts";
import RatingPrompt from "./components/RatingPrompt";
import ScrollToTop from "./components/ScrollToTop";
import About from "./pages/About";
import Admin from "./pages/Admin";
import Alternatives from "./pages/Alternatives";
import AppDetail from "./pages/AppDetail";
import Categories from "./pages/Categories";
import Compare from "./pages/Compare";
import Contact from "./pages/Contact";
import Explore from "./pages/Explore";
import Home from "./pages/Home";
import { Privacy, Terms } from "./pages/Legal";
import NotFound from "./pages/NotFound";
import Recent from "./pages/Recent";
import ReleaseRadar from "./pages/ReleaseRadar";
import Suggest from "./pages/Suggest";
import { isDesktopShell } from "./services/desktop";

function skipToContent(event) {
  if (!isDesktopShell()) return;
  const main = document.getElementById("main-content");
  if (!main) return;
  event.preventDefault();
  main.setAttribute("tabindex", "-1");
  main.focus({ preventScroll: true });
  main.scrollIntoView();
}

export default function App() {
  const location = useLocation();
  const isAdmin = location.pathname.startsWith("/admin");

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content" onClick={skipToContent}>
        Skip to content
      </a>
      <ScrollToTop />
      <Navbar />
      <ErrorBoundary key={location.pathname}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/explore" element={<Explore />} />
          <Route path="/categories" element={<Categories />} />
          <Route path="/alternatives" element={<Alternatives />} />
          <Route path="/compare" element={<Compare />} />
          <Route path="/releases" element={<ReleaseRadar />} />
          <Route path="/recent" element={<Recent />} />
          <Route path="/suggest" element={<Suggest />} />
          <Route path="/apps/:slug" element={<AppDetail />} />
          <Route path="/about" element={<About />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/privacy" element={<Privacy />} />
          <Route path="/terms" element={<Terms />} />
          <Route path="/admin" element={<Admin />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </ErrorBoundary>
      {!isAdmin && <Footer />}
      <PwaPrompts />
      {!isAdmin && <RatingPrompt />}
    </div>
  );
}
