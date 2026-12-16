import { isDesktopShell } from "./desktop";

let waitingWorker = null;

export function isPwaSupported() {
  return (
    typeof window !== "undefined" &&
    typeof navigator !== "undefined" &&
    "serviceWorker" in navigator &&
    !isDesktopShell()
  );
}

export function canRegisterServiceWorker() {
  return import.meta.env.PROD && isPwaSupported();
}

export function registerServiceWorker() {
  if (!canRegisterServiceWorker()) return;

  const register = () => {
    navigator.serviceWorker
      .register("/sw.js")
      .then((registration) => {
        if (registration.waiting && navigator.serviceWorker.controller) {
          waitingWorker = registration.waiting;
          window.dispatchEvent(new CustomEvent("freevault:update-ready"));
        }
        registration.addEventListener("updatefound", () => {
          const installing = registration.installing;
          if (!installing) return;
          installing.addEventListener("statechange", () => {
            if (installing.state === "installed" && navigator.serviceWorker.controller) {
              waitingWorker = installing;
              window.dispatchEvent(new CustomEvent("freevault:update-ready"));
            }
          });
        });
      })
      .catch(() => {
        // Offline shell is an enhancement; never block the app on registration.
      });

    let refreshing = false;
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (refreshing) return;
      refreshing = true;
      window.location.reload();
    });
  };

  if (document.readyState === "complete") register();
  else window.addEventListener("load", register, { once: true });
}

export async function applyServiceWorkerUpdate() {
  try {
    const registration = await navigator.serviceWorker?.getRegistration();
    const worker = waitingWorker || registration?.waiting;
    if (worker) {
      worker.postMessage({ type: "SKIP_WAITING" });
      return;
    }
  } catch {
    // Fall through to a plain reload.
  }
  window.location.reload();
}
