export type View = "new" | "links";

type Props = {
  view: View;
  onView: (v: View) => void;
  count: number | null;
  onLogout: () => void;
};

export function Header({ view, onView, count, onLogout }: Props) {
  const tab = (active: boolean) =>
    `transition-colors ${active ? "text-fg" : "text-muted hover:text-fg"}`;

  return (
    <header className="flex items-center justify-between">
      <h1 className="text-base font-medium tracking-tight">
        transload
        <span className="text-accent motion-safe:animate-blink">_</span>
      </h1>
      <nav className="flex items-center gap-5 text-sm sm:gap-7">
        <button
          type="button"
          className={tab(view === "new")}
          onClick={() => onView("new")}
        >
          new
        </button>
        <button
          type="button"
          className={tab(view === "links")}
          onClick={() => onView("links")}
        >
          links
          {count !== null && <span className="ml-2 text-muted">{count}</span>}
        </button>
        <button
          type="button"
          className="text-muted/60 transition-colors hover:text-fg"
          onClick={onLogout}
        >
          logout
        </button>
      </nav>
    </header>
  );
}
