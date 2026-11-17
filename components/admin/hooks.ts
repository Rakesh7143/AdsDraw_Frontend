// Small data hooks shared by admin sections.
import { useCallback, useEffect, useRef, useState } from 'react';

import type { AdminApi } from './Sheet';

/** `value` trimmed, after the user stops typing for `ms`. */
export function useDebounced(value: string, ms = 350) {
  const [q, setQ] = useState(value.trim());
  useEffect(() => {
    const t = setTimeout(() => setQ(value.trim()), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return q;
}

/**
 * Paged list loader for `{ [key]: rows, has_more }` endpoints: reloads page 1 when `url`
 * changes (or `url` is null = paused), appends on loadMore. Late answers for an old url are dropped.
 */
export function usePaged(api: AdminApi, url: string | null, key: string) {
  const [rows, setRows] = useState<any[]>([]);
  const [meta, setMeta] = useState<any>(null);
  const [page, setPage] = useState(1);
  const [more, setMore] = useState(false);
  const [loading, setLoading] = useState(!!url);
  const [error, setError] = useState('');
  const current = useRef(url);
  current.current = url;

  const fetchPage = useCallback(
    async (p: number) => {
      if (!url) return;
      setLoading(true);
      setError('');
      try {
        const r = await api(`${url}${url.includes('?') ? '&' : '?'}page=${p}`);
        if (current.current !== url) return;
        if (r.ok) {
          setRows((old) => (p === 1 ? r.data[key] || [] : [...old, ...(r.data[key] || [])]));
          setMore(!!r.data.has_more);
          setMeta(r.data);
          setPage(p);
        } else {
          setError(r.data?.error || 'Could not load. Pull down or try again.');
        }
      } catch {
        if (current.current === url) setError('Check your connection and try again.');
      } finally {
        if (current.current === url) setLoading(false);
      }
    },
    [api, url, key]
  );

  useEffect(() => {
    if (!url) {
      setRows([]);
      setMeta(null);
      setMore(false);
      setLoading(false);
      return;
    }
    fetchPage(1);
  }, [fetchPage, url]);

  return { rows, meta, more, loading, error, loadMore: () => fetchPage(page + 1), reload: () => fetchPage(1) };
}
