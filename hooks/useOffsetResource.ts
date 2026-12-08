"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ApiListPage } from "@/lib/api/warehouse";

export function useOffsetResource<T>(
  loadPage: (page: number, signal: AbortSignal) => Promise<ApiListPage<T>>,
  enabled = true,
) {
  const [items, setItems] = useState<T[]>([]);
  const [page, setPage] = useState<ApiListPage<T>["page"] | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [loading, setLoading] = useState(enabled);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [refreshVersion, setRefreshVersion] = useState(0);
  const controllerRef = useRef<AbortController | null>(null);
  const generationRef = useRef(0);
  const previousLoadRef = useRef(loadPage);
  const previousPageRef = useRef(currentPage);

  const refresh = useCallback(() => setRefreshVersion((version) => version + 1), []);

  useEffect(() => {
    // Defer state updates to a microtask (set-state-in-effect rule); `active` drops stale runs.
    let active = true;
    let controller: AbortController | undefined;
    queueMicrotask(() => {
      if (!active) return;
      if (!enabled) {
        generationRef.current += 1;
        controllerRef.current?.abort();
        setLoading(false);
        return;
      }

      const queryChanged = previousLoadRef.current !== loadPage;
      if (queryChanged) {
        previousLoadRef.current = loadPage;
        previousPageRef.current = currentPage;
        setItems([]);
        setPage(null);
        if (currentPage !== 1) {
          previousPageRef.current = 1;
          setCurrentPage(1);
          return;
        }
      }

      const isPageChangeWithExistingData =
        previousPageRef.current !== currentPage && page !== null;
      previousPageRef.current = currentPage;

      controllerRef.current?.abort();
      controller = new AbortController();
      const signal = controller.signal;
      controllerRef.current = controller;
      const generation = ++generationRef.current;
      if (queryChanged && !isPageChangeWithExistingData) {
        setItems([]);
        setPage(null);
      }
      setLoading(true);
      setError(null);

      void loadPage(currentPage, signal)
        .then((result) => {
          if (generation !== generationRef.current || signal.aborted) return;
          setHasLoaded(true);
          const lastPage = Math.max(1, Math.ceil((result.page.total ?? 0) / result.page.limit));
          if (currentPage > lastPage) {
            setCurrentPage(lastPage);
            return;
          }
          setItems(result.items);
          setPage(result.page);
        })
        .catch((cause) => {
          if (generation !== generationRef.current || signal.aborted) return;
          setHasLoaded(true);
          setError(cause instanceof Error ? cause.message : "โหลดข้อมูลไม่สำเร็จ");
        })
        .finally(() => {
          if (generation === generationRef.current && !signal.aborted)
            setLoading(false);
        });
    });

    return () => {
      active = false;
      generationRef.current += 1;
      controller?.abort();
    };
  }, [currentPage, enabled, loadPage, refreshVersion]);

  return { items, page, currentPage, setCurrentPage, loading, initialLoading: loading && !hasLoaded, error, refresh };
}
