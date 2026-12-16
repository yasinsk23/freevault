import { useEffect, useState } from "react";
import { Download, RefreshCw, WifiOff, X } from "lucide-react";

import { applyServiceWorkerUpdate } from "../services/pwa";

export default function PwaPrompts() {
  const [updateReady, setUpdateReady] = useState(false);
  const [offline, setOffline] = useState(
    () => typeof navigator !== "undefined" && navigator.onLine === false,
  );
  const [installPrompt, setInstallPrompt] = useState(null);
  const [installDismissed, setInstallDismissed] = useState(false);

  useEffect(() => {
    const onOnline = () => setOffline(false);
    const onOffline = () => setOffline(true);
    const onUpdate = () => setUpdateReady(true);
    const onInstallPrompt = (event) => {
      event.preventDefault();
      setInstallPrompt(event);
    };

    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    window.addEventListener("freevault:update-ready", onUpdate);
    window.addEventListener("beforeinstallprompt", onInstallPrompt);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("freevault:update-ready", onUpdate);
      window.removeEventListener("beforeinstallprompt", onInstallPrompt);
    };
  }, []);

  const install = async () => {
    if (!installPrompt) return;
    installPrompt.prompt();
    try {
      await installPrompt.userChoice;
    } finally {
      setInstallPrompt(null);
      setInstallDismissed(true);
    }
  };

  const showInstall = Boolean(installPrompt) && !installDismissed;
  if (!offline && !updateReady && !showInstall) return null;

  return (
    <div className="pwa-prompts" aria-live="polite">
      {offline && (
        <div className="pwa-toast pwa-toast--offline" role="status">
          <WifiOff size={16} aria-hidden="true" />
          <span>You are offline. Showing saved content when available.</span>
        </div>
      )}
      {updateReady && (
        <div className="pwa-toast pwa-toast--update" role="status">
          <RefreshCw size={16} aria-hidden="true" />
          <span>A new version of FreeVault is ready.</span>
          <button type="button" className="button button--small" onClick={applyServiceWorkerUpdate}>
            Reload
          </button>
        </div>
      )}
      {showInstall && (
        <div className="pwa-toast pwa-toast--install" role="status">
          <Download size={16} aria-hidden="true" />
          <span>Install FreeVault for quick access.</span>
          <button type="button" className="button button--small" onClick={install}>
            Install
          </button>
          <button
            type="button"
            className="pwa-toast-close"
            aria-label="Dismiss install prompt"
            onClick={() => {
              setInstallDismissed(true);
              setInstallPrompt(null);
            }}
          >
            <X size={14} aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
