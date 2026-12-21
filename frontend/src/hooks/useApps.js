import { useCallback, useEffect, useRef, useState } from "react";

import { getApps, getSearch } from "../services/api";

export function useApiQuery(loader, deps = [], { enabled = true } = {}) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(Boolean(enabled));
  const [error, setError] = useState(null);
  const [refreshVersion, setRefreshVersion] = useState(0);
  const loaderRef = useRef(loader);
  loaderRef.current = loader;
  const dependencyKey = JSON.stringify(deps);

  useEffect(() => {
    if (!enabled) {
      setLoading(false);
      return undefined;
    }
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    loaderRef
      .current(controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) {
          setData(result);
          setLoading(false);
        }
      })
      .catch((requestError) => {
        if (requestError.name === "AbortError") return;
        setError(requestError);
        setLoading(false);
      });
    return () => controller.abort();
  }, [dependencyKey, enabled, refreshVersion]);

  const reload = useCallback(() => setRefreshVersion((value) => value + 1), []);
  return { data, loading, error, reload };
}

export function useApps(params) {
  return useApiQuery((signal) => getApps(params, signal), [params]);
}

export function useSearch(params) {
  return useApiQuery((signal) => getSearch(params, signal), [params]);
}

export function useDebouncedValue(value, delay = 350) {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delay);
    return () => window.clearTimeout(timer);
  }, [value, delay]);

  return debounced;
}

const DEFAULT_PAGE_TITLE = "FreeVault — Free & Open-Source Software Catalog";

export function usePageMeta(title, description, options = {}) {
  const { noindex = false, jsonLd = null } = options || {};
  const jsonLdText = jsonLd ? JSON.stringify(jsonLd).replace(/</g, "\\u003c") : null;

  useEffect(() => {
    const created = [];
    const restores = [];
    const ensureMeta = (attribute, key) => {
      let element = document.head.querySelector(`meta[${attribute}="${key}"]`);
      if (!element) {
        element = document.createElement("meta");
        element.setAttribute(attribute, key);
        document.head.appendChild(element);
        created.push(element);
      }
      return element;
    };
    const setMeta = (attribute, key, value) => {
      if (!value) return;
      const element = ensureMeta(attribute, key);
      restores.push([element, "content", element.getAttribute("content")]);
      element.setAttribute("content", value);
    };

    const previousTitle = document.title;
    document.title = title ? `${title} — FreeVault` : DEFAULT_PAGE_TITLE;
    if (description) setMeta("name", "description", description);
    setMeta("property", "og:title", document.title);
    setMeta("name", "twitter:title", document.title);
    if (description) {
      setMeta("property", "og:description", description);
      setMeta("name", "twitter:description", description);
    }

    const pathname =
      window.location.pathname === "/"
        ? "/"
        : window.location.pathname.replace(/\/+$/, "");
    const pageUrl = `${window.location.origin}${pathname}`;
    let canonical = document.head.querySelector('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement("link");
      canonical.setAttribute("rel", "canonical");
      document.head.appendChild(canonical);
      created.push(canonical);
    }
    restores.push([canonical, "href", canonical.getAttribute("href")]);
    canonical.setAttribute("href", pageUrl);
    setMeta("property", "og:url", pageUrl);
    setMeta(
      "name",
      "robots",
      noindex ? "noindex, nofollow" : "index, follow, max-image-preview:large",
    );

    const existingJsonLd = document.getElementById("page-jsonld");
    const hadJsonLd = Boolean(existingJsonLd);
    const previousJsonLd = existingJsonLd?.textContent ?? null;
    if (jsonLdText) {
      const script = existingJsonLd || document.createElement("script");
      if (!existingJsonLd) {
        script.type = "application/ld+json";
        script.id = "page-jsonld";
        document.head.appendChild(script);
      }
      script.textContent = jsonLdText;
    } else if (existingJsonLd) {
      existingJsonLd.remove();
    }

    return () => {
      document.title = previousTitle;
      for (const [element, attribute, oldValue] of restores.reverse()) {
        if (oldValue == null) element.removeAttribute(attribute);
        else element.setAttribute(attribute, oldValue);
      }
      for (const element of created) element.remove();
      const currentJsonLd = document.getElementById("page-jsonld");
      if (hadJsonLd && currentJsonLd) currentJsonLd.textContent = previousJsonLd;
      else if (!hadJsonLd && currentJsonLd) currentJsonLd.remove();
    };
  }, [title, description, noindex, jsonLdText]);
}

export function useAdminSession() {
  const [token, setToken] = useState(() => {
    try {
      return sessionStorage.getItem("freevault_admin_token") || "";
    } catch {
      return "";
    }
  });

  const saveToken = useCallback((nextToken) => {
    sessionStorage.setItem("freevault_admin_token", nextToken);
    setToken(nextToken);
  }, []);

  const clearToken = useCallback(() => {
    sessionStorage.removeItem("freevault_admin_token");
    setToken("");
  }, []);

  return { token, saveToken, clearToken };
}
