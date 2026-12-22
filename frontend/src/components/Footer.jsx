import { ArrowUpRight, LockKeyhole, MonitorDown, ShieldCheck, Smartphone } from "lucide-react";
import { Link } from "react-router-dom";

import Logo from "./Logo";
import { CONTACT_EMAIL, CONTACT_URL, REPOSITORY_URL } from "../contact";

export { CONTACT_EMAIL };

export default function Footer() {
  return (
    <footer className="footer">
      <div className="shell footer-grid">
        <div className="footer-brand">
          <Logo />
          <p>
            A curated gateway to genuinely free and open-source software. No trials,
            no paywalls, no developer jargon required.
          </p>
          <div className="footer-assurance">
            <ShieldCheck size={16} aria-hidden="true" />
            License-checked and source-linked
          </div>
        </div>

        <div className="footer-links">
          <div>
            <h2>Discover</h2>
            <Link to="/explore">All applications</Link>
            <Link to="/categories">Categories</Link>
            <Link to="/alternatives">Paid app alternatives</Link>
            <Link to="/compare">Compare apps</Link>
            <Link to="/releases">Release Radar</Link>
            <Link to="/recent">Recently added</Link>
            <Link to="/suggest">Suggest an app</Link>
          </div>
          <div>
            <h2>FreeVault</h2>
            <Link to="/about">About & standards</Link>
            <Link to="/contact">Contact & corrections</Link>
            {CONTACT_EMAIL ? (
              <a href={`mailto:${CONTACT_EMAIL}`}>Email {CONTACT_EMAIL}</a>
            ) : (
              <a href={CONTACT_URL} target="_blank" rel="noreferrer">
                GitHub issues <ArrowUpRight size={12} aria-hidden="true" />
              </a>
            )}
            <a href={REPOSITORY_URL} target="_blank" rel="noreferrer">
              Source code <ArrowUpRight size={12} aria-hidden="true" />
            </a>
            <a
              href="https://github.com/yasinsk23/freevault/releases/tag/desktop-v1.0.3"
              target="_blank"
              rel="noreferrer"
              className="footer-desktop"
            >
              <MonitorDown size={13} aria-hidden="true" /> Desktop app
            </a>
            <a
              href="https://github.com/yasinsk23/freevault/releases/tag/android-v1.0.3"
              target="_blank"
              rel="noreferrer"
              className="footer-desktop"
            >
              <Smartphone size={13} aria-hidden="true" /> Android app
            </a>
            <Link to="/admin" className="footer-admin">
              <LockKeyhole size={13} aria-hidden="true" /> Admin console
            </Link>
          </div>
          <div>
            <h2>Legal</h2>
            <Link to="/privacy">Privacy</Link>
            <Link to="/terms">Terms</Link>
            <a href="https://spdx.org/licenses/" target="_blank" rel="noreferrer">
              SPDX licenses <ArrowUpRight size={12} aria-hidden="true" />
            </a>
          </div>
        </div>
      </div>

      <div className="shell footer-bottom">
        <p>© {new Date().getFullYear()} FreeVault. Independent and not affiliated with listed projects.</p>
        <p className="footer-promise">Discover more. Pay less. Use open source.</p>
      </div>
    </footer>
  );
}
