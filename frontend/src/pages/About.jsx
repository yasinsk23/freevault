import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BadgeCheck,
  Ban,
  Check,
  Database,
  FileSearch,
  GitBranch,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import { Link } from "react-router-dom";

import {
  CONTACT_EMAIL,
  CONTACT_URL,
  OPERATOR_NAME,
  OPERATOR_PROFILE_URL,
  REPOSITORY_URL,
  contactLabel,
} from "../contact";
import { usePageMeta } from "../hooks/useApps";
import { PRINCIPLES } from "../utils";

const REVIEW_STEPS = [
  {
    number: "01",
    title: "Discover from official sources",
    copy: "FreeVault looks at project repositories and official project sites. Discovery only produces candidates; it never publishes anything by itself.",
  },
  {
    number: "02",
    title: "Apply deterministic rules",
    copy: "The license must be on a reviewed OSI-approved allowlist. The project needs a public repository, an official website, and a legitimate distribution source.",
  },
  {
    number: "03",
    title: "Quarantine uncertainty",
    copy: "If the license is missing, custom, mixed, or ambiguous, the project stays unpublished. A human reviewer can resolve evidence, but an AI system cannot approve a listing.",
  },
  {
    number: "04",
    title: "Monitor after publication",
    copy: "Release feeds, archived status, repository activity, and official links are checked on a schedule. Failed checks are recorded without erasing previously verified evidence.",
  },
];

const ALLOWED_EXAMPLES = [
  "MIT",
  "Apache-2.0",
  "GPL-2.0-only / GPL-2.0-or-later",
  "GPL-3.0-only / GPL-3.0-or-later",
  "AGPL-3.0-only / AGPL-3.0-or-later",
  "LGPL-2.1 / LGPL-3.0",
  "MPL-2.0",
  "BSD licenses",
  "PostgreSQL",
];

const NOT_ALLOWED = [
  "Source-available licenses that restrict commercial use",
  "“Free for personal use” proprietary licenses",
  "Custom licenses with unclear redistribution terms",
  "Projects whose code is open but whose required server is paid and closed",
  "Repositories with no verifiable license file or official licensing statement",
];

export default function About() {
  usePageMeta(
    "About FreeVault & verification standards",
    "Who runs FreeVault, how verification and license checks work, how often listings are rechecked, and how to report a correction.",
  );

  return (
    <main id="main-content" className="app-main about-page">
      <section className="page-hero about-hero">
        <div className="shell">
          <div className="page-kicker">
            <span className="kicker-line" />
            About FreeVault
          </div>
          <div className="about-hero-grid">
            <div>
              <h1>
                A smaller catalog.<br />
                <span>A trustier one.</span>
              </h1>
              <p className="about-lede">
                FreeVault exists because “free software” online is buried under trials,
                ad-supported downloads, and confusing license language. We curate a small
                set of genuinely open-source applications and show the evidence behind each
                listing.
              </p>
            </div>
            <div className="about-manifesto">
              <ShieldCheck size={22} aria-hidden="true" />
              <p>
                We would rather explain thirty trustworthy tools than list thirty thousand
                we cannot verify. Quality over catalog size is not a slogan here; it is the
                publication rule.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="shell section" aria-labelledby="beliefs-heading">
        <div className="section-heading">
          <div>
            <p className="eyebrow">What we believe</p>
            <h2 id="beliefs-heading">Three rules we do not bend.</h2>
          </div>
        </div>
        <div className="principle-grid">
          {PRINCIPLES.map((principle, index) => (
            <article className="principle-card" key={principle.title}>
              <span className="principle-number">{String(index + 1).padStart(2, "0")}</span>
              <h3>{principle.title}</h3>
              <p>{principle.copy}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="shell section" aria-labelledby="operator-heading">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Who runs FreeVault</p>
            <h2 id="operator-heading">An independent catalog with a named operator.</h2>
            <p className="section-copy">
              FreeVault is operated independently by {OPERATOR_NAME}, who maintains the
              public source code and reviews correction reports. It is not a company, an
              ad network, or a software vendor, and no project pays for a listing.
            </p>
          </div>
        </div>
        <div className="limits-grid">
          <article>
            <GitBranch size={19} aria-hidden="true" />
            <h3>Operator</h3>
            <p>
              {OPERATOR_NAME} (
              <a
                href={OPERATOR_PROFILE_URL}
                className="text-link"
                target="_blank"
                rel="noreferrer"
              >
                github.com/yasinsk23
              </a>
              ) builds and maintains FreeVault. The catalog code and data pipeline are
              public at{" "}
              <a
                href={REPOSITORY_URL}
                className="text-link"
                target="_blank"
                rel="noreferrer"
              >
                github.com/yasinsk23/freevault
              </a>
              . Read the{" "}
              <Link to="/privacy" className="text-link">
                privacy policy
              </Link>{" "}
              for what the site stores.
            </p>
          </article>
          <article>
            <FileSearch size={19} aria-hidden="true" />
            <h3>Verification and rechecks</h3>
            <p>
              Discovery, license checks, release monitoring, and link checks run
              automatically on a schedule. A full verification pass covers every published
              app at least weekly; uncertain or changed projects are quarantined for human
              review rather than silently published.
            </p>
          </article>
          <article>
            <ShieldCheck size={19} aria-hidden="true" />
            <h3>Report a problem</h3>
            <p>
              Use the{" "}
              <Link to="/contact" className="text-link">
                contact page
              </Link>{" "}
              or the{" "}
              <a
                href={CONTACT_EMAIL ? `mailto:${CONTACT_EMAIL}` : CONTACT_URL}
                className="text-link"
                target={CONTACT_EMAIL ? undefined : "_blank"}
                rel={CONTACT_EMAIL ? undefined : "noreferrer"}
              >
                {contactLabel()}
              </a>{" "}
              issue tracker. Include the app name, what looks wrong, and a link to official
              evidence when you can.
            </p>
          </article>
        </div>
      </section>

      <section className="shell section" aria-labelledby="review-heading">
        <div className="review-layout">
          <div className="review-intro">
            <p className="eyebrow">The review pipeline</p>
            <h2 id="review-heading">How a project earns a listing.</h2>
            <p>
              Every candidate follows the same path. Automation collects facts and applies
              fixed rules; it does not judge whether software is “good” and it never
              overrides a license failure.
            </p>
            <div className="review-principles">
              <span><Check size={14} /> Deterministic eligibility</span>
              <span><Check size={14} /> Human review for edge cases</span>
              <span><Check size={14} /> No AI approval</span>
              <span><Check size={14} /> No binaries executed</span>
            </div>
          </div>
          <ol className="review-steps">
            {REVIEW_STEPS.map((step) => (
              <li key={step.number}>
                <span className="review-step-number">{step.number}</span>
                <div>
                  <h3>{step.title}</h3>
                  <p>{step.copy}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="shell section" aria-labelledby="license-heading">
        <div className="license-policy">
          <div className="license-policy-head">
            <p className="eyebrow">License policy</p>
            <h2 id="license-heading">Open means an OSI-approved license.</h2>
            <p>
              A listing must resolve to a recognized SPDX identifier on FreeVault&apos;s
              reviewed allowlist. GitHub&apos;s detected license is a starting point, not
              the final word—project licensing pages and bundled-component terms can differ.
            </p>
          </div>
          <div className="license-columns">
            <div className="license-column license-column--allowed">
              <h3><Check size={15} /> Generally eligible</h3>
              <ul>
                {ALLOWED_EXAMPLES.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
            <div className="license-column license-column--blocked">
              <h3><X size={15} /> Not eligible on its own</h3>
              <ul>
                {NOT_ALLOWED.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          </div>
          <div className="license-note">
            <AlertTriangle size={15} aria-hidden="true" />
            <p>
              Even on an eligible license, bundled assets, add-ons, model weights, and
              optional hosted services can carry different terms. FreeVault surfaces the
              main project license; it does not provide legal advice or audit every
              dependency.
            </p>
          </div>
        </div>
      </section>

      <section className="shell section" aria-labelledby="limits-heading">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Honest boundaries</p>
            <h2 id="limits-heading">What FreeVault is not.</h2>
            <p className="section-copy">
              Clarity about limits is part of trust. These statements are as important as
              the promises.
            </p>
          </div>
        </div>
        <div className="limits-grid">
          <article>
            <Ban size={19} aria-hidden="true" />
            <h3>Not a security guarantee</h3>
            <p>An open license does not prove software is safe. We do not perform a full security audit of every release.</p>
          </article>
          <article>
            <GitBranch size={19} aria-hidden="true" />
            <h3>Not affiliated with projects</h3>
            <p>Listings are independent. Project names and trademarks belong to their respective owners.</p>
          </article>
          <article>
            <Database size={19} aria-hidden="true" />
            <h3>Not a download host</h3>
            <p>We link to official project pages. We do not mirror installers, bundle binaries, or execute downloaded software.</p>
          </article>
          <article>
            <Sparkles size={19} aria-hidden="true" />
            <h3>Not AI-curated</h3>
            <p>AI or automation may collect metadata and flag candidates. Eligibility decisions are deterministic and never made by an AI model.</p>
          </article>
        </div>
      </section>

      <section className="shell section" aria-labelledby="evidence-heading">
        <div className="evidence-panel">
          <div className="evidence-copy">
            <p className="eyebrow">Evidence over badges</p>
            <h2 id="evidence-heading">Each listing shows its work.</h2>
            <p>
              Detail pages show license evidence, the official repository, release dates,
              project health, and the last time links were checked. If something is stale or
              uncertain, the listing says so instead of hiding it.
            </p>
            <div className="evidence-icons">
              <span><FileSearch size={15} /> Official source linked</span>
              <span><Activity size={15} /> Health monitored</span>
              <span><BadgeCheck size={15} /> License checked</span>
            </div>
            <Link to="/explore" className="button">
              Explore verified apps <ArrowRight size={16} />
            </Link>
          </div>
          <div className="evidence-card" aria-hidden="true">
            <div className="evidence-card-head">
              <span className="evidence-dot" />
              verification record
            </div>
            <dl>
              <div><dt>License</dt><dd className="ok">SPDX allowlist</dd></div>
              <div><dt>Source</dt><dd className="ok">Official repository</dd></div>
              <div><dt>Release feed</dt><dd className="ok">Monitoring enabled</dd></div>
              <div><dt>Binaries</dt><dd className="muted">Never executed</dd></div>
              <div><dt>AI approval</dt><dd className="muted">Never used</dd></div>
              <div><dt>Uncertainty</dt><dd className="warn">Quarantined</dd></div>
            </dl>
            <div className="evidence-seal">
              <ShieldCheck size={20} />
              <span><strong>Published</strong><small>evidence reviewed</small></span>
            </div>
          </div>
        </div>
      </section>

      <section className="shell section">
        <div className="category-help">
          <div className="category-help-icon"><FileSearch size={22} /></div>
          <div>
            <h2>Found a mistake?</h2>
            <p>
              License metadata can change and links can rot. Correction reports are
              reviewed before anything is edited.
            </p>
          </div>
          <Link to="/contact" className="button button--secondary">
            Report a correction <ArrowRight size={15} />
          </Link>
        </div>
      </section>
    </main>
  );
}
