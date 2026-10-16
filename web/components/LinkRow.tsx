import type { LinkItem } from "../lib/api";
import { downloadUrl, formatBytes, hostOf, timeAgo } from "../lib/format";
import { useCopy } from "../hooks/useCopy";
import { ConfirmButton } from "./ConfirmButton";

type Props = {
  link: LinkItem;
  selected: boolean;
  onToggle: () => void;
  onDelete: () => void;
};

export function LinkRow({ link, selected, onToggle, onDelete }: Props) {
  const { copied, copy } = useCopy();
  const name = link.filename || "download.bin";
  const url = downloadUrl(link);

  return (
    <li
      className={`group flex items-center gap-4 rounded-xl px-4 py-3.5 transition-colors hover:bg-surface ${
        selected ? "bg-surface" : ""
      }`}
    >
      <input
        type="checkbox"
        className="cb"
        checked={selected}
        onChange={onToggle}
        aria-label={`select ${name}`}
      />

      <div className="min-w-0 flex-1">
        <div className="truncate text-sm" title={name}>
          {name}
        </div>
        <div className="truncate text-xs text-muted">
          {hostOf(link.original_url)}
        </div>
      </div>

      <span className="w-16 shrink-0 text-sm text-muted sm:w-20">
        {formatBytes(link.content_length)}
      </span>
      <span className="hidden w-24 shrink-0 text-sm text-muted md:block">
        {timeAgo(link.created_at)}
      </span>

      <div className="flex shrink-0 items-center gap-3 text-sm transition-opacity sm:opacity-0 sm:group-focus-within:opacity-100 sm:group-hover:opacity-100">
        <button
          type="button"
          onClick={() => copy(url)}
          className="text-muted transition-colors hover:text-fg"
        >
          {copied ? "copied" : "copy"}
        </button>
        <a
          href={url}
          aria-label={`download ${name}`}
          title="download"
          className="text-muted transition-colors hover:text-fg"
        >
          ↓
        </a>
        <ConfirmButton
          label="×"
          confirmLabel="delete?"
          title="delete"
          onConfirm={onDelete}
          className="text-muted transition-colors hover:text-danger"
          armedClassName="text-danger"
        />
      </div>
    </li>
  );
}
