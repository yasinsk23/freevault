import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { installDesktopLinkHandling, installDesktopNavigation, isDesktopShell } from "../services/desktop";

function clickEvent() {
  return new MouseEvent("click", { bubbles: true, cancelable: true, button: 0 });
}

function keyEvent(key, modifiers = {}) {
  return new KeyboardEvent("keydown", {
    key,
    bubbles: true,
    cancelable: true,
    ...modifiers,
  });
}

describe("desktop shell link handling", () => {
  let cleanup = () => {};

  beforeEach(() => {
    delete globalThis.__freevaultDesktopLinksInstalled;
    delete globalThis.__freevaultDesktopNavigationInstalled;
    delete globalThis.__TAURI__;
    delete window.__TAURI_INTERNALS__;
    document.body.innerHTML = "";
  });

  afterEach(() => {
    cleanup();
    cleanup = () => {};
    vi.restoreAllMocks();
    delete globalThis.__TAURI__;
    delete window.__TAURI_INTERNALS__;
    delete globalThis.__freevaultDesktopLinksInstalled;
    delete globalThis.__freevaultDesktopNavigationInstalled;
    document.body.innerHTML = "";
  });

  it("detects the desktop shell only when Tauri is present", () => {
    expect(isDesktopShell()).toBe(false);
    window.__TAURI_INTERNALS__ = {};
    expect(isDesktopShell()).toBe(true);
  });

  it("leaves links alone in a normal browser", () => {
    const anchor = document.createElement("a");
    anchor.href = "https://github.com/yasinsk23/freevault";
    document.body.appendChild(anchor);

    cleanup = installDesktopLinkHandling();
    const event = clickEvent();
    anchor.dispatchEvent(event);

    expect(event.defaultPrevented).toBe(false);
  });

  it("opens external links in the system browser inside the desktop shell", async () => {
    window.__TAURI_INTERNALS__ = {};
    const invoke = vi.fn().mockResolvedValue(undefined);
    globalThis.__TAURI__ = { core: { invoke } };

    const anchor = document.createElement("a");
    anchor.href = "https://github.com/yasinsk23/freevault";
    document.body.appendChild(anchor);

    cleanup = installDesktopLinkHandling();
    const event = clickEvent();
    anchor.dispatchEvent(event);

    expect(event.defaultPrevented).toBe(true);
    expect(invoke).toHaveBeenCalledWith("open_external", {
      url: "https://github.com/yasinsk23/freevault",
    });
  });

  it("keeps internal navigation inside the app window", () => {
    window.__TAURI_INTERNALS__ = {};
    const invoke = vi.fn();
    globalThis.__TAURI__ = { core: { invoke } };

    const anchor = document.createElement("a");
    anchor.href = "/apps/kodi";
    document.body.appendChild(anchor);

    cleanup = installDesktopLinkHandling();
    const event = clickEvent();
    anchor.dispatchEvent(event);

    expect(event.defaultPrevented).toBe(false);
    expect(invoke).not.toHaveBeenCalled();
  });
});

describe("desktop shell history navigation", () => {
  let cleanup = () => {};

  beforeEach(() => {
    delete globalThis.__freevaultDesktopLinksInstalled;
    delete globalThis.__freevaultDesktopNavigationInstalled;
    delete globalThis.__TAURI__;
    delete window.__TAURI_INTERNALS__;
    document.body.innerHTML = "";
  });

  afterEach(() => {
    cleanup();
    cleanup = () => {};
    vi.restoreAllMocks();
    delete globalThis.__TAURI__;
    delete window.__TAURI_INTERNALS__;
    delete globalThis.__freevaultDesktopLinksInstalled;
    delete globalThis.__freevaultDesktopNavigationInstalled;
    document.body.innerHTML = "";
  });

  it("ignores history shortcuts in a normal browser", () => {
    const back = vi.spyOn(window.history, "back").mockImplementation(() => {});

    cleanup = installDesktopNavigation();
    const event = keyEvent("ArrowLeft", { altKey: true });
    document.dispatchEvent(event);

    expect(event.defaultPrevented).toBe(false);
    expect(back).not.toHaveBeenCalled();
  });

  it("navigates back and forward with keyboard shortcuts", () => {
    window.__TAURI_INTERNALS__ = {};
    const back = vi.spyOn(window.history, "back").mockImplementation(() => {});
    const forward = vi.spyOn(window.history, "forward").mockImplementation(() => {});

    cleanup = installDesktopNavigation();
    const backEvent = keyEvent("ArrowLeft", { altKey: true });
    document.dispatchEvent(backEvent);
    const forwardEvent = keyEvent("ArrowRight", { altKey: true });
    document.dispatchEvent(forwardEvent);

    expect(backEvent.defaultPrevented).toBe(true);
    expect(forwardEvent.defaultPrevented).toBe(true);
    expect(back).toHaveBeenCalledTimes(1);
    expect(forward).toHaveBeenCalledTimes(1);
  });

  it("navigates with the mouse back and forward buttons", () => {
    window.__TAURI_INTERNALS__ = {};
    const back = vi.spyOn(window.history, "back").mockImplementation(() => {});
    const forward = vi.spyOn(window.history, "forward").mockImplementation(() => {});

    cleanup = installDesktopNavigation();
    const backEvent = new MouseEvent("mouseup", { bubbles: true, cancelable: true, button: 3 });
    document.dispatchEvent(backEvent);
    const forwardEvent = new MouseEvent("mouseup", { bubbles: true, cancelable: true, button: 4 });
    document.dispatchEvent(forwardEvent);

    expect(backEvent.defaultPrevented).toBe(true);
    expect(forwardEvent.defaultPrevented).toBe(true);
    expect(back).toHaveBeenCalledTimes(1);
    expect(forward).toHaveBeenCalledTimes(1);
  });

  it("treats a horizontal trackpad swipe as history navigation", () => {
    window.__TAURI_INTERNALS__ = {};
    const back = vi.spyOn(window.history, "back").mockImplementation(() => {});
    const forward = vi.spyOn(window.history, "forward").mockImplementation(() => {});

    cleanup = installDesktopNavigation();
    const swipeRight = new WheelEvent("wheel", {
      bubbles: true,
      cancelable: true,
      deltaX: -200,
      deltaY: 4,
    });
    document.body.dispatchEvent(swipeRight);
    const momentum = new WheelEvent("wheel", {
      bubbles: true,
      cancelable: true,
      deltaX: -90,
      deltaY: 3,
    });
    document.body.dispatchEvent(momentum);

    expect(swipeRight.defaultPrevented).toBe(true);
    expect(back).toHaveBeenCalledTimes(1);

    cleanup();
    delete globalThis.__freevaultDesktopNavigationInstalled;
    cleanup = installDesktopNavigation();

    const swipeLeft = new WheelEvent("wheel", {
      bubbles: true,
      cancelable: true,
      deltaX: 200,
      deltaY: 4,
    });
    document.body.dispatchEvent(swipeLeft);

    expect(swipeLeft.defaultPrevented).toBe(true);
    expect(forward).toHaveBeenCalledTimes(1);
  });
});
