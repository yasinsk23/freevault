import { useState } from "react";
import { ArrowRight, Mail, MessageSquare, ShieldAlert } from "lucide-react";

import {
  CONTACT_EMAIL,
  CONTACT_NEW_ISSUE_URL,
  CONTACT_URL,
  contactLabel,
} from "../contact";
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
    if (CONTACT_EMAIL) {
      window.location.href = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
      return;
    }
    const issueBody = `${body}\n\nPlease replace this text with the details above if your browser did not prefill it.`;
    window.location.href = `${CONTACT_NEW_ISSUE_URL}?title=${encodeURIComponent(subject)}&body=${encodeURIComponent(issueBody)}`;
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
              {CONTACT_EMAIL
                ? "This form opens your email app with the details filled in."
                : "This form opens a pre-filled public GitHub issue in a new page so you can submit the report."}{" "}
              FreeVault only asks for the details you choose to send. Reports are reviewed
              before any listing is edited.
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
              {CONTACT_EMAIL ? "Open email draft" : "Open pre-filled issue"}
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
              <h2>{CONTACT_EMAIL ? "Direct email" : "Project issue tracker"}</h2>
              <a
                href={CONTACT_EMAIL ? `mailto:${CONTACT_EMAIL}` : CONTACT_URL}
                className="text-link"
                target={CONTACT_EMAIL ? undefined : "_blank"}
                rel={CONTACT_EMAIL ? undefined : "noreferrer"}
              >
                {contactLabel()} <ArrowRight size={14} />
              </a>
              <p className="side-fine-print">
                FreeVault is operated by Yasin. Reports are handled through the public
                project tracker so corrections stay transparent.
              </p>
            </div>
          </aside>
        </div>
      </section>
    </main>
  );
}
