import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { installDesktopLinkHandling, isDesktopShell } from "../services/desktop";

function clickEvent() {
  return new MouseEvent("click", { bubbles: true, cancelable: true, button: 0 });
}

describe("desktop shell link handling", () => {
  let cleanup = () => {};

  beforeEach(() => {
    delete globalThis.__freevaultDesktopLinksInstalled;
    delete globalThis.__TAURI__;
    delete window.__TAURI_INTERNALS__;
    document.body.innerHTML = "";
  });

  afterEach(() => {
    cleanup();
    cleanup = () => {};
    delete globalThis.__TAURI__;
    delete window.__TAURI_INTERNALS__;
    delete globalThis.__freevaultDesktopLinksInstalled;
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
