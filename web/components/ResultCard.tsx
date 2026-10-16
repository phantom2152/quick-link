import { useState } from "react";
import type { CreateResponse } from "../lib/api";
import { formatBytes, hostOf } from "../lib/format";
import { useCopy } from "../hooks/useCopy";

export type Result = CreateResponse & { source: string };

const COMMANDS = {
  wget: (u: string) => `wget "${u}"`,
  curl: (u: string) => `curl -LO "${u}"`,
  aria2c: (u: string) => `aria2c "${u}"`,
} as const;
type Tool = keyof typeof COMMANDS;
const TOOLS = Object.keys(COMMANDS) as Tool[];

const STORAGE_KEY = "tl_tool";

function readTool(): Tool {
  try {
    const v = localStorage.getItem(STORAGE_KEY);
    if (v && (TOOLS as string[]).includes(v)) return v as Tool;
  } catch {
    /* storage unavailable */
  }
  return "curl";
}

export function ResultCard({ result }: { result: Result }) {
  const [tool, setTool] = useState<Tool>(readTool);
  const linkCopy = useCopy();
  const cmdCopy = useCopy();

  const url = location.origin + result.download_url;
  const cmd = COMMANDS[tool](url);

  function pick(t: Tool) {
    setTool(t);
    try {
      localStorage.setItem(STORAGE_KEY, t);
    } catch {
      /* ignore */
    }
  }

  return (
    <section className="mt-10 rounded-2xl bg-surface p-5 sm:p-8">
      <h2 className="break-all text-lg">{result.metadata.filename}</h2>
      <p className="mt-1.5 text-sm text-muted">
        {formatBytes(result.metadata.content_length)} · {hostOf(result.source)}
        {result.is_existing && " · already generated"}
      </p>

      <div className="mt-6 flex items-stretch gap-3">
        <div
          className="min-w-0 flex-1 truncate rounded-xl bg-bg px-4 py-4 text-sm text-accent"
          title={url}
        >
          {url.replace(/^https?:\/\//, "")}
        </div>
        <button
          type="button"
          onClick={() => linkCopy.copy(url)}
          className="shrink-0 rounded-xl bg-accent px-5 text-sm font-medium text-accent-ink"
        >
          {linkCopy.copied ? "copied" : "copy"}
        </button>
        <a
          href={url}
          target="_blank"
          rel="noreferrer"
          className="hidden shrink-0 items-center rounded-xl bg-raised px-5 text-sm sm:flex"
        >
          open ↗
        </a>
      </div>

      <div className="mt-6 flex gap-6 text-sm" role="tablist">
        {TOOLS.map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={t === tool}
            onClick={() => pick(t)}
            className={`-mb-px border-b-2 pb-1.5 transition-colors ${
              t === tool
                ? "border-accent text-accent"
                : "border-transparent text-muted hover:text-fg"
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      <button
        type="button"
        onClick={() => cmdCopy.copy(cmd)}
        title="click to copy"
        className="mt-5 flex w-full items-center gap-3 text-left text-sm"
      >
        <span className="text-accent">$</span>
        <span className="min-w-0 flex-1 truncate">{cmd}</span>
        <span className="shrink-0 text-xs text-accent">
          {cmdCopy.copied ? "copied" : ""}
        </span>
      </button>
    </section>
  );
}
