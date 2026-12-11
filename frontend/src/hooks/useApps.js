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

export function usePageMeta(title, description) {
  useEffect(() => {
    const previousTitle = document.title;
    document.title = title ? `${title} — FreeVault` : "FreeVault";
    let meta = document.querySelector('meta[name="description"]');
    const previousDescription = meta?.getAttribute("content");
    if (description) {
      if (!meta) {
        meta = document.createElement("meta");
        meta.setAttribute("name", "description");
        document.head.appendChild(meta);
      }
      meta.setAttribute("content", description);
    }
    return () => {
      document.title = previousTitle;
      if (meta && previousDescription) meta.setAttribute("content", previousDescription);
    };
  }, [title, description]);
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
