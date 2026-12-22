import { usePageMeta } from "../hooks/useApps";

export function Privacy() {
  usePageMeta(
    "Privacy",
    "What FreeVault stores and what it does not: no public accounts, no tracking cookies, no third-party analytics.",
  );
  return (
    <main id="main-content" className="app-main legal-page">
      <section className="page-hero page-hero--small">
        <div className="shell">
          <div className="page-kicker"><span className="kicker-line" />Legal</div>
          <h1>Privacy</h1>
          <p>Last updated: 22 December 2026</p>
        </div>
      </section>
      <article className="shell legal-content">
        <h2>The short version</h2>
        <p>
          FreeVault is a public catalog. Browsing does not require an account, and the site
          does not use advertising cookies, third-party analytics, or cross-site trackers.
        </p>

        <h2>What the server sees</h2>
        <p>
          Requests to the FreeVault API pass through Cloudflare, which processes standard
          connection metadata such as your IP address, browser user agent, requested path,
          and timestamp to deliver and protect the service. The application uses the IP
          address for short-lived rate-limit counters so abusive traffic does not take the
          catalog offline. When you submit a rating or comment, the server stores a one-way
          hash of your IP address (combined with a server secret) rather than the raw
          address. FreeVault does not sell this information or use it for advertising.
        </p>

        <h2>Ratings, comments, and suggestions</h2>
        <p>
          Ratings and comments you submit are stored on the server. Comments show the
          display name you enter (or &quot;Anonymous&quot;) and your message publicly. Ratings
          store the score, optional feedback, and a random client identifier generated in
          your browser. Suggestions store the repository link and optional note you provide
          and are reviewed by the administrator. Do not include sensitive personal
          information in public comments or suggestions.
        </p>

        <h2>Local browser storage</h2>
        <p>
          The public site stores a few small preferences in your browser&apos;s local storage:
          your light/dark theme choice, a random client identifier used to recognise your
          own rating, and a short list of apps you downloaded so FreeVault can offer a
          rating prompt. These stay in your browser and can be cleared at any time. The
          service worker caches public pages and catalog metadata so the site can work
          offline; it never caches installer binaries or administrative responses. The
          administrative console keeps its bearer token in session storage, which disappears
          when the tab or browser session ends. No secret is bundled into the frontend
          source.
        </p>

        <h2>External links and contact</h2>
        <p>
          Application pages link to official project sites, repositories, and downloads.
          Once you follow an external link, that site&apos;s privacy policy applies.
          FreeVault does not control those sites and does not receive their analytics.
          Contact reports sent through the contact page are handled through your own email
          application or the public GitHub issue tracker, depending on the configured
          contact channel. Messages are used only to investigate and respond to the report.
        </p>
      </article>
    </main>
  );
}

export function Terms() {
  usePageMeta(
    "Terms",
    "FreeVault terms: an independent discovery catalog, no warranty, and official-source links.",
  );
  return (
    <main id="main-content" className="app-main legal-page">
      <section className="page-hero page-hero--small">
        <div className="shell">
          <div className="page-kicker"><span className="kicker-line" />Legal</div>
          <h1>Terms of use</h1>
          <p>Last updated: 22 December 2026</p>
        </div>
      </section>
      <article className="shell legal-content">
        <h2>What FreeVault provides</h2>
        <p>
          FreeVault is an independent discovery catalog. Listings are informational and link
          to software maintained by third parties. FreeVault is not affiliated with, endorsed
          by, or sponsored by the projects it lists.
        </p>

        <h2>No warranty</h2>
        <p>
          The catalog is provided “as is.” FreeVault makes no warranty that a listing is
          complete, current, or error-free, and does not guarantee that software is secure or
          suitable for a particular purpose. Open-source licenses grant rights directly from
          the project; the license text controls.
        </p>

        <h2>Downloads and licenses</h2>
        <p>
          Always download from the official site linked on a listing. FreeVault does not host
          installers or execute binaries. You are responsible for reviewing the license and
          deciding whether a tool fits your use case.
        </p>

        <h2>Acceptable use</h2>
        <p>
          Do not attempt to disrupt the service, bypass administrative authentication, or
          scrape at a rate that harms availability. Public API rate limits may be applied.
        </p>

        <h2>Corrections</h2>
        <p>
          If you believe a listing is inaccurate or a license is misrepresented, report it
          through the contact page. Accurate evidence is reviewed and, where warranted,
          the listing is corrected or unpublished.
        </p>
      </article>
    </main>
  );
}
