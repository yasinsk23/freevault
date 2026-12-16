import { useEffect, useState } from "react";

import { appInitials, appLogoUrl } from "../utils";

export default function AppMark({ app, size = "md" }) {
  const accent = app?.category?.accent || "#e04a70";
  const logoUrl = appLogoUrl(app);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [logoUrl]);

  const showFallback = !logoUrl || failed;

  return (
    <span
      className={`app-mark app-mark--${size}`}
      style={{ "--mark-accent": accent }}
      aria-hidden="true"
    >
      {showFallback ? (
        <span className="app-mark-initials">{appInitials(app?.name)}</span>
      ) : (
        <img
          className="app-mark-logo"
          src={logoUrl}
          alt=""
          loading={size === "lg" || size === "xl" ? "eager" : "lazy"}
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
        />
      )}
    </span>
  );
}
