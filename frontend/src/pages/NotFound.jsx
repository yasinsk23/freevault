import { ArrowLeft, Compass, Search } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";

import SearchBar from "../components/SearchBar";
import { usePageMeta } from "../hooks/useApps";

export default function NotFound() {
  usePageMeta("Page not found", "This FreeVault page does not exist.", { noindex: true });
  const navigate = useNavigate();
  return (
    <main id="main-content" className="app-main notfound-page">
      <section className="shell notfound">
        <div className="notfound-code" aria-hidden="true">404</div>
        <div className="notfound-copy">
          <p className="eyebrow">A dead link in the vault</p>
          <h1>This shelf is empty.</h1>
          <p>
            The page you asked for does not exist, or the application was renamed, merged,
            or removed from the catalog.
          </p>
          <div className="notfound-search">
            <SearchBar
              placeholder="Search for an app instead…"
              onSubmit={(term) => {
                navigate(term ? `/explore?q=${encodeURIComponent(term)}` : "/explore");
              }}
            />
          </div>
          <div className="notfound-actions">
            <Link to="/explore" className="button">
              <Search size={16} /> Browse the catalog
            </Link>
            <Link to="/" className="button button--secondary">
              <ArrowLeft size={16} /> Back home
            </Link>
          </div>
          <p className="notfound-hint">
            <Compass size={14} /> Tip: start from <Link to="/categories">a category</Link> if you
            are not sure what the app is called.
          </p>
        </div>
      </section>
    </main>
  );
}
