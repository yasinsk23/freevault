import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, ArrowUpRight, Menu, Moon, Sun, X } from "lucide-react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";

import Logo from "./Logo";
import { isDesktopShell } from "../services/desktop";
import { applyTheme, getStoredTheme } from "../services/theme";

const NAV_LINKS = [
  { to: "/", label: "Home", end: true },
  { to: "/explore", label: "Explore" },
  { to: "/categories", label: "Categories" },
  { to: "/alternatives", label: "Alternatives" },
  { to: "/releases", label: "Release Radar" },
  { to: "/recent", label: "Recently added" },
  { to: "/suggest", label: "Suggest an app" },
  { to: "/about", label: "About" },
];

export default function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [theme, setTheme] = useState(getStoredTheme);
  const location = useLocation();
  const navigate = useNavigate();
  const desktop = isDesktopShell();
  const [historyPosition, setHistoryPosition] = useState(() =>
    desktop ? window.history.state?.idx ?? 0 : 0,
  );
  const [furthestPosition, setFurthestPosition] = useState(historyPosition);

  useEffect(() => {
    if (!desktop) return;
    const position = window.history.state?.idx ?? 0;
    setHistoryPosition(position);
    setFurthestPosition((previous) => Math.max(previous, position));
  }, [desktop, location.key]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    document.body.style.overflow = menuOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [menuOpen]);

  return (
    <header className={`navbar ${scrolled ? "is-scrolled" : ""}`}>
      <div className="shell nav-inner">
        {desktop && (
          <div className="desktop-history" role="group" aria-label="Navigation history">
            <button
              type="button"
              className="history-button"
              onClick={() => navigate(-1)}
              disabled={historyPosition <= 0}
              aria-label="Go back"
              title="Go back (Alt+Left)"
            >
              <ArrowLeft size={16} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="history-button"
              onClick={() => navigate(1)}
              disabled={historyPosition >= furthestPosition}
              aria-label="Go forward"
              title="Go forward (Alt+Right)"
            >
              <ArrowRight size={16} aria-hidden="true" />
            </button>
          </div>
        )}

        <Logo />

        <nav className="desktop-nav" aria-label="Primary navigation">
          {NAV_LINKS.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.end}
              className={({ isActive }) => `nav-link ${isActive ? "is-active" : ""}`}
            >
              {link.label}
            </NavLink>
          ))}
        </nav>

        <div className="nav-actions">
          <button
            type="button"
            className="theme-toggle"
            onClick={() => setTheme((current) => (current === "light" ? "dark" : "light"))}
            aria-label={theme === "light" ? "Switch to dark theme" : "Switch to light theme"}
            title={theme === "light" ? "Switch to dark theme" : "Switch to light theme"}
          >
            {theme === "light" ? (
              <Moon size={16} aria-hidden="true" />
            ) : (
              <Sun size={16} aria-hidden="true" />
            )}
          </button>
          <span className="free-badge">
            <span className="free-dot" aria-hidden="true" />
            100% free
          </span>
          <Link to="/explore" className="button button--small nav-cta">
            Browse apps
            <ArrowUpRight size={15} aria-hidden="true" />
          </Link>
          <button
            type="button"
            className="menu-toggle"
            aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={menuOpen}
            aria-controls="mobile-navigation"
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? <X size={21} /> : <Menu size={21} />}
          </button>
        </div>
      </div>

      {menuOpen && (
        <div id="mobile-navigation" className="mobile-menu">
          <nav aria-label="Mobile navigation" className="mobile-nav">
            {NAV_LINKS.map((link, index) => (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.end}
                style={{ "--menu-index": index }}
                className={({ isActive }) => `mobile-nav-link ${isActive ? "is-active" : ""}`}
              >
                <span>{link.label}</span>
                <ArrowUpRight size={18} aria-hidden="true" />
              </NavLink>
            ))}
          </nav>
          <div className="mobile-menu-foot">
            <span className="free-badge">
              <span className="free-dot" aria-hidden="true" />
              Every app is free & open source
            </span>
            <p>Discover more. Pay less. Use open source.</p>
          </div>
        </div>
      )}
    </header>
  );
}
