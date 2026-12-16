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

/**
 * Native webview history gestures (mouse back/forward buttons, trackpad swipes
 * and keyboard shortcuts) are unreliable inside Tauri: wry disables swipe
 * navigation on Windows/Linux and macOS only synthesises raw mouse events.
 * These handlers give the desktop shell browser-style history navigation that
 * matches the route history React Router maintains in HashRouter.
 */

const SWIPE_THRESHOLD = 140;
const SWIPE_TIMEOUT = 300;
const SWIPE_AXIS_RATIO = 1.5;

function scrollsHorizontally(element) {
  let node = element;
  while (node && node !== document.body) {
    if (node instanceof HTMLElement) {
      const overflowX = window.getComputedStyle(node).overflowX;
      if (/(auto|scroll)/.test(overflowX) && node.scrollWidth > node.clientWidth + 4) {
        return true;
      }
    }
    node = node.parentElement;
  }
  return false;
}

export function installDesktopNavigation() {
  if (!isDesktopShell()) return () => {};
  if (globalThis.__freevaultDesktopNavigationInstalled) return () => {};
  globalThis.__freevaultDesktopNavigationInstalled = true;

  let swipeDistance = 0;
  let lastSwipeAt = 0;
  let swipeLockedUntil = 0;

  const go = (direction) => {
    if (direction === "back") window.history.back();
    else window.history.forward();
  };

  const onKeyDown = (event) => {
    if (event.defaultPrevented) return;
    const back =
      event.key === "BrowserBack" ||
      (event.altKey && event.key === "ArrowLeft") ||
      (event.metaKey && event.key === "[");
    const forward =
      event.key === "BrowserForward" ||
      (event.altKey && event.key === "ArrowRight") ||
      (event.metaKey && event.key === "]");
    if (!back && !forward) return;
    event.preventDefault();
    go(back ? "back" : "forward");
  };

  const onMouseUp = (event) => {
    if (event.button !== 3 && event.button !== 4) return;
    event.preventDefault();
    go(event.button === 3 ? "back" : "forward");
  };

  const onWheel = (event) => {
    if (event.ctrlKey || event.deltaX === 0) return;
    if (Math.abs(event.deltaX) < Math.abs(event.deltaY) * SWIPE_AXIS_RATIO) return;
    if (scrollsHorizontally(event.target)) return;

    const now = Date.now();
    if (now < swipeLockedUntil) {
      event.preventDefault();
      return;
    }
    if (now - lastSwipeAt > SWIPE_TIMEOUT || Math.sign(swipeDistance) !== Math.sign(event.deltaX)) {
      swipeDistance = 0;
    }
    lastSwipeAt = now;
    swipeDistance += event.deltaX;

    if (Math.abs(swipeDistance) < SWIPE_THRESHOLD) return;
    event.preventDefault();
    // Finger swiped right (negative deltaX) goes back, left goes forward.
    go(swipeDistance < 0 ? "back" : "forward");
    swipeDistance = 0;
    swipeLockedUntil = now + 500;
  };

  document.addEventListener("keydown", onKeyDown);
  document.addEventListener("mouseup", onMouseUp);
  document.addEventListener("wheel", onWheel, { passive: false });

  return () => {
    document.removeEventListener("keydown", onKeyDown);
    document.removeEventListener("mouseup", onMouseUp);
    document.removeEventListener("wheel", onWheel);
  };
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
