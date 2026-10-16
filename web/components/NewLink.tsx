import { useEffect, useRef, useState, type FormEvent } from "react";
import { api, type CreateResponse } from "../lib/api";
import { ResultCard, type Result } from "./ResultCard";

type Props = {
  active: boolean; // false while the "links" tab is showing
  onCreated: (r: CreateResponse) => void;
};

export function NewLink({ active, onCreated }: Props) {
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // "paste anywhere": pasting outside a text field drops the text into the input
  useEffect(() => {
    if (!active) return;
    const onPaste = (e: ClipboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (
        t &&
        (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)
      )
        return;
      const text = e.clipboardData?.getData("text")?.trim();
      if (!text) return;
      setUrl(text);
      setError(null);
      inputRef.current?.focus();
    };
    document.addEventListener("paste", onPaste);
    return () => document.removeEventListener("paste", onPaste);
  }, [active]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const value = url.trim();
    if (!value || busy) return;

    setBusy(true);
    setError(null);
    try {
      const data = await api.createLink(value);
      setResult({ ...data, source: value });
      onCreated(data);
    } catch (err) {
      setResult(null);
      setError(err instanceof Error ? err.message : "Failed to create link");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mt-16 sm:mt-20">
      <form onSubmit={submit} className="flex items-stretch gap-3">
        <label className="flex h-14 min-w-0 flex-1 items-center gap-3 rounded-xl border border-line bg-surface px-4 focus-within:border-accent/50">
          <span className="text-lg text-accent">$</span>
          <input
            ref={inputRef}
            autoFocus
            type="text"
            inputMode="url"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            autoComplete="off"
            placeholder="https://example.com/file.zip"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            className="w-full min-w-0 bg-transparent text-sm text-fg outline-none placeholder:text-muted/60"
          />
        </label>
        <button
          type="submit"
          disabled={busy || !url.trim()}
          className="shrink-0 rounded-xl bg-accent px-5 text-sm font-medium text-accent-ink transition-opacity disabled:opacity-40 sm:px-7"
        >
          {busy ? "..." : "generate"}
        </button>
      </form>

      <p className="mt-3.5 text-sm text-muted">
        paste anywhere · enter to generate
      </p>
      {error && (
        <p className="mt-3 text-sm text-danger" role="alert">
          {error}
        </p>
      )}

      {result && <ResultCard result={result} />}
    </section>
  );
}
