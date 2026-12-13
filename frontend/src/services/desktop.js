/**
 * Desktop-shell integration.
 *
 * When FreeVault runs inside Tauri, links that leave the app (GitHub, project
 * websites, email) must open in the system browser instead of navigating the
 * bundled webview. The web build keeps its normal browser behaviour.
 */

const EXTERNAL_PROTOCOLS = new Set(["http:", "https:", "mailto:"]);

export function isDesktopShell() {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

export function openExternally(url) {
  const invoke = globalThis.__TAURI__?.core?.invoke;
  if (!invoke) return Promise.resolve(false);
  return invoke("open_external", { url }).then(
    () => true,
    () => false,
  );
}

function toAbsoluteUrl(href) {
  try {
    return new URL(href, window.location.href);
  } catch {
    return null;
  }
}

function isLeavingApp(url) {
  if (!EXTERNAL_PROTOCOLS.has(url.protocol)) return false;
  if (url.protocol === "mailto:") return true;
  return url.origin !== window.location.origin;
}

export function installDesktopLinkHandling() {
  if (!isDesktopShell()) return () => {};
  if (globalThis.__freevaultDesktopLinksInstalled) return () => {};
  globalThis.__freevaultDesktopLinksInstalled = true;

  const onClick = (event) => {
    if (event.defaultPrevented || event.button !== 0) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

    const anchor = event.target?.closest?.("a[href]");
    if (!anchor || anchor.hasAttribute("download")) return;

    const url = toAbsoluteUrl(anchor.getAttribute("href"));
    if (!url || !isLeavingApp(url)) return;

    event.preventDefault();
    void openExternally(url.href);
  };

  const onAuxClick = (event) => {
    if (event.button !== 1) return;
    const anchor = event.target?.closest?.("a[href]");
    if (!anchor) return;
    const url = toAbsoluteUrl(anchor.getAttribute("href"));
    if (!url || !isLeavingApp(url)) return;
    event.preventDefault();
    void openExternally(url.href);
  };

  const nativeWindowOpen = window.open;
  window.open = (url, ...rest) => {
    const target = toAbsoluteUrl(String(url ?? ""));
    if (target && isLeavingApp(target)) {
      void openExternally(target.href);
      return null;
    }
    return nativeWindowOpen.call(window, url, ...rest);
  };

  document.addEventListener("click", onClick);
  document.addEventListener("auxclick", onAuxClick);

  return () => {
    document.removeEventListener("click", onClick);
    document.removeEventListener("auxclick", onAuxClick);
    window.open = nativeWindowOpen;
  };
}
