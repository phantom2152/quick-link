import { useCallback, useEffect, useRef, useState } from "react";
import { api, PAGE_SIZE, type LinkItem } from "../lib/api";
import { downloadUrl } from "../lib/format";
import { useCopy } from "../hooks/useCopy";
import { ConfirmButton } from "./ConfirmButton";
import { LinkRow } from "./LinkRow";

const errMsg = (e: unknown) =>
  e instanceof Error ? e.message : "Something went wrong";

type Props = {
  active: boolean; // false while the "new" tab is showing (we stay mounted)
  refreshKey: number; // bump to refetch, e.g. after a link was created
  onTotal: (n: number) => void; // unfiltered total, for the nav badge
};

export function LinksList({ active, refreshKey, onTotal }: Props) {
  const [input, setInput] = useState("");
  const [q, setQ] = useState("");
  const [items, setItems] = useState<LinkItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const filterRef = useRef<HTMLInputElement>(null);
  const reqId = useRef(0); // ignore responses from superseded requests
  const listCopy = useCopy();

  // Debounce the filter box
  useEffect(() => {
    const t = setTimeout(() => setQ(input.trim()), 250);
    return () => clearTimeout(t);
  }, [input]);

  // (Re)load pages 1..pages for the current filter
  const load = useCallback(
    async (pages: number) => {
      const id = ++reqId.current;
      setLoading(true);
      try {
        const results = await Promise.all(
          Array.from({ length: pages }, (_, i) =>
            api.listLinks({ q, page: i + 1 }),
          ),
        );
        if (id !== reqId.current) return;

        const seen = new Set<string>();
        const merged: LinkItem[] = [];
        for (const r of results)
          for (const l of r.urls)
            if (!seen.has(l.id)) {
              seen.add(l.id);
              merged.push(l);
            }

        const newTotal = results[results.length - 1]!.total;
        setItems(merged);
        setTotal(newTotal);
        setPage(pages);
        setError(null);
        if (!q) onTotal(newTotal); // only the unfiltered total feeds the badge
      } catch (e) {
        if (id === reqId.current) setError(errMsg(e));
      } finally {
        if (id === reqId.current) setLoading(false);
      }
    },
    [q, onTotal],
  );

  // New filter -> back to page 1 with nothing selected
  useEffect(() => {
    setSelected(new Set());
    load(1);
  }, [load]);

  // Parent bumped refreshKey (a link was created): refetch what's loaded
  const handledKey = useRef(refreshKey);
  useEffect(() => {
    if (handledKey.current === refreshKey) return;
    handledKey.current = refreshKey;
    load(page);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshKey]);

  // "/" jumps to the filter box (only while this tab is showing)
  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA")) return;
      e.preventDefault();
      filterRef.current?.focus();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [active]);

  async function loadMore() {
    if (loadingMore) return;
    const id = reqId.current;
    setLoadingMore(true);
    try {
      const res = await api.listLinks({ q, page: page + 1 });
      if (id !== reqId.current) return;
      setItems((prev) => {
        const seen = new Set(prev.map((x) => x.id));
        return [...prev, ...res.urls.filter((x) => !seen.has(x.id))];
      });
      setTotal(res.total);
      setPage(page + 1);
      if (!q) onTotal(res.total);
    } catch (e) {
      if (id === reqId.current) setError(errMsg(e));
    } finally {
      setLoadingMore(false);
    }
  }

  async function remove(ids: string[]) {
    try {
      await api.deleteLinks(ids);
      setSelected((prev) => {
        const next = new Set(prev);
        ids.forEach((i) => next.delete(i));
        return next;
      });
      // Re-fetch what was loaded so paging offsets stay correct after deletes
      const newTotal = Math.max(0, total - ids.length);
      await load(Math.max(1, Math.min(page, Math.ceil(newTotal / PAGE_SIZE))));
    } catch (e) {
      setError(errMsg(e));
    }
  }

  function toggle(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function copyAsList() {
    const urls = items.filter((l) => selected.has(l.id)).map(downloadUrl);
    listCopy.copy(urls.join("\n"));
  }

  const btn =
    "h-12 rounded-xl bg-surface px-5 text-sm transition-colors hover:bg-raised";

  return (
    <section className="mt-10">
      <div className="flex flex-wrap items-center gap-3">
        <label className="flex h-12 min-w-48 flex-1 items-center gap-3 rounded-xl bg-surface px-4 focus-within:ring-1 focus-within:ring-accent/40">
          <span className="text-muted">/</span>
          <input
            ref={filterRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="filter by name or host"
            spellCheck={false}
            autoComplete="off"
            className="w-full min-w-0 bg-transparent text-sm outline-none placeholder:text-muted"
          />
        </label>

        {selected.size > 0 && (
          <>
            <span className="text-sm text-accent">
              {selected.size} selected
            </span>
            <button type="button" onClick={copyAsList} className={btn}>
              {listCopy.copied ? "copied" : "copy as list"}
            </button>
            <ConfirmButton
              label="delete"
              confirmLabel="confirm?"
              onConfirm={() => remove([...selected])}
              className={`${btn} text-danger`}
              armedClassName={`${btn} bg-danger text-bg hover:bg-danger`}
            />
          </>
        )}
      </div>

      {error && (
        <p className="mt-4 text-sm text-danger" role="alert">
          {error}
        </p>
      )}

      <ul className={`mt-5 transition-opacity ${loading ? "opacity-60" : ""}`}>
        {items.map((link) => (
          <LinkRow
            key={link.id}
            link={link}
            selected={selected.has(link.id)}
            onToggle={() => toggle(link.id)}
            onDelete={() => remove([link.id])}
          />
        ))}
      </ul>

      {!loading && items.length === 0 && !error && (
        <p className="px-4 py-10 text-sm text-muted">
          {q ? "no links match that filter" : "no links yet"}
        </p>
      )}

      {total > 0 && (
        <div className="mt-4 flex items-center justify-between px-4 text-sm text-muted">
          <span>
            {items.length} of {total}
          </span>
          {items.length < total && (
            <button
              type="button"
              onClick={loadMore}
              disabled={loadingMore}
              className="transition-colors hover:text-fg disabled:opacity-60"
            >
              {loadingMore ? "loading…" : "load more ↓"}
            </button>
          )}
        </div>
      )}
    </section>
  );
}
