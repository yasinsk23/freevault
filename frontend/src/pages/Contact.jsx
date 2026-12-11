import { useState } from "react";
import { ArrowRight, Mail, MessageSquare, ShieldAlert } from "lucide-react";

import { CONTACT_EMAIL } from "../components/Footer";
import { usePageMeta } from "../hooks/useApps";

const TOPICS = [
  { value: "correction", label: "A listing is wrong or outdated" },
  { value: "license", label: "License or eligibility concern" },
  { value: "safety", label: "Safety or security concern" },
  { value: "suggestion", label: "Suggest an application" },
  { value: "other", label: "Something else" },
];

export default function Contact() {
  usePageMeta(
    "Contact & corrections",
    "Report an outdated listing, a license concern, or suggest an open-source application for FreeVault.",
  );
  const [form, setForm] = useState({ topic: "correction", app: "", message: "" });

  const update = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }));

  const handleSubmit = (event) => {
    event.preventDefault();
    const topic = TOPICS.find((item) => item.value === form.topic)?.label || "FreeVault";
    const subject = `[FreeVault] ${topic}${form.app ? `: ${form.app}` : ""}`;
    const body = `${form.message}\n\n---\nApplication: ${form.app || "n/a"}\nTopic: ${topic}\nSent from the FreeVault contact page.`;
    window.location.href = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  };

  return (
    <main id="main-content" className="app-main contact-page">
      <section className="page-hero">
        <div className="shell">
          <div className="page-kicker">
            <span className="kicker-line" />
            Corrections & contact
          </div>
          <div className="contact-heading">
            <h1>Help keep the vault honest.</h1>
            <p>
              License metadata changes, projects move, and links rot. If you spot a mistake,
              tell us. Correction reports are reviewed before any listing is edited.
            </p>
          </div>
        </div>
      </section>

      <section className="shell section">
        <div className="contact-layout">
          <form className="contact-form" onSubmit={handleSubmit}>
            <h2>Send a report</h2>
            <p className="form-note">
              This form opens your email app with the details filled in. FreeVault does not
              run a public comment system, so nothing is posted publicly.
            </p>

            <div className="field">
              <label htmlFor="contact-topic">What is this about?</label>
              <div className="select-wrap">
                <select id="contact-topic" value={form.topic} onChange={update("topic")}>
                  {TOPICS.map((topic) => (
                    <option key={topic.value} value={topic.value}>{topic.label}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="field">
              <label htmlFor="contact-app">Application or page (optional)</label>
              <input
                id="contact-app"
                type="text"
                value={form.app}
                onChange={update("app")}
                placeholder="e.g. GIMP detail page"
                autoComplete="off"
              />
            </div>

            <div className="field">
              <label htmlFor="contact-message">Details</label>
              <textarea
                id="contact-message"
                rows={6}
                value={form.message}
                onChange={update("message")}
                placeholder="What is wrong, and what should it say instead? Links to official evidence are helpful."
                required
              />
            </div>

            <button type="submit" className="button">
              <Mail size={16} aria-hidden="true" />
              Open email draft
            </button>
          </form>

          <aside className="contact-aside">
            <div className="contact-card">
              <MessageSquare size={19} aria-hidden="true" />
              <h2>What to include</h2>
              <ul>
                <li>The page or application name</li>
                <li>What looks incorrect</li>
                <li>A link to official evidence when possible</li>
                <li>Whether you represent the project</li>
              </ul>
            </div>
            <div className="contact-card">
              <ShieldAlert size={19} aria-hidden="true" />
              <h2>Safety issues</h2>
              <p>
                For an actively exploited vulnerability, contact the project&apos;s security
                team first. FreeVault does not operate an emergency response service.
              </p>
            </div>
            <div className="contact-card contact-card--quiet">
              <h2>Direct email</h2>
              <a href={`mailto:${CONTACT_EMAIL}`} className="text-link">
                {CONTACT_EMAIL} <ArrowRight size={14} />
              </a>
              <p className="side-fine-print">
                Replace this placeholder address with the real operator contact before
                deploying.
              </p>
            </div>
          </aside>
        </div>
      </section>
    </main>
  );
}
