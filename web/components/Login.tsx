import { useState, type FormEvent } from "react";
import { api } from "../lib/api";

export function Login({ onSuccess }: { onSuccess: () => void }) {
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!password || busy) return;
    setBusy(true);
    setError(null);
    try {
      await api.login(password);
      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed");
      setPassword("");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-sm flex-col justify-center px-5">
      <h1 className="mb-10 text-base font-medium tracking-tight">
        transload
        <span className="text-accent motion-safe:animate-blink">_</span>
      </h1>

      <form onSubmit={submit} className="flex flex-col gap-3">
        <label className="flex h-12 items-center gap-3 rounded-xl border border-line bg-surface px-4 focus-within:border-accent/50">
          <span className="text-accent">#</span>
          <input
            type="password"
            autoFocus
            autoComplete="current-password"
            placeholder="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full bg-transparent text-sm text-fg outline-none placeholder:text-muted"
          />
        </label>
        <button
          type="submit"
          disabled={busy || !password}
          className="h-12 rounded-xl bg-accent text-sm font-medium text-accent-ink transition-opacity disabled:opacity-40"
        >
          {busy ? "..." : "unlock"}
        </button>
        <p className="h-5 text-sm text-danger" role="alert">
          {error}
        </p>
      </form>
    </div>
  );
}
