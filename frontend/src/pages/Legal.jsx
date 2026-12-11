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
          <p>Last updated: 10 December 2026</p>
        </div>
      </section>
      <article className="shell legal-content">
        <h2>The short version</h2>
        <p>
          FreeVault is a read-only public catalog. Browsing does not require an account, and
          the public site does not use advertising cookies, third-party analytics, or
          cross-site trackers.
        </p>

        <h2>What the server sees</h2>
        <p>
          Like most web servers, the FreeVault API records basic request information such as
          the path, timestamp, response status, and IP address for operational logging and
          rate limiting. These logs are used to keep the service available and are not sold
          or used for advertising.
        </p>

        <h2>Local browser storage</h2>
        <p>
          The public site does not create an account or store a profile. The administrative
          console keeps its bearer token in the browser&apos;s session storage so a reload does
          not require retyping it; the token disappears when the tab or browser session
          ends. No secret is bundled into the frontend source.
        </p>

        <h2>External links</h2>
        <p>
          Application pages link to official project sites and repositories. Once you follow
          an external link, that site&apos;s privacy policy applies. FreeVault does not control
          those sites and does not receive their analytics.
        </p>

        <h2>Contact</h2>
        <p>
          Correction reports are sent by email through your own mail application. Messages
          are used only to investigate and respond to the report.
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
          <p>Last updated: 10 December 2026</p>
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
