import { useEffect, useState } from "react";
import { api, ApiError, setUnauthorizedHandler } from "./lib/api";
import { Header, type View } from "./components/Header";
import { Login } from "./components/Login";
import { NewLink } from "./components/NewLink";
import { LinksList } from "./components/LinksList";

type Auth = "checking" | "authed" | "anon" | "offline";

export function App() {
  const [auth, setAuth] = useState<Auth>("checking");
  const [view, setView] = useState<View>("new");
  const [count, setCount] = useState<number | null>(null); // reported by LinksList
  const [refreshKey, setRefreshKey] = useState(0); // bump -> LinksList refetches

  // On load: ask the server whether we're logged in. Any later 401 -> login screen.
  useEffect(() => {
    setUnauthorizedHandler(() => setAuth("anon"));
    api
      .me()
      .then(() => setAuth("authed"))
      .catch((e) =>
        setAuth(e instanceof ApiError && e.status === 401 ? "anon" : "offline"),
      );
    return () => setUnauthorizedHandler(null);
  }, []);

  async function logout() {
    await api.logout().catch(() => {});
    setAuth("anon");
    setCount(null);
    setView("new");
  }

  if (auth === "checking") return null;

  if (auth === "offline") {
    return (
      <div className="mx-auto flex min-h-screen max-w-sm flex-col items-start justify-center gap-4 px-5 text-sm">
        <p className="text-danger">couldn't reach the server</p>
        <button
          type="button"
          onClick={() => location.reload()}
          className="rounded-xl bg-surface px-5 py-3 hover:bg-raised"
        >
          retry
        </button>
      </div>
    );
  }

  if (auth === "anon") {
    return <Login onSuccess={() => setAuth("authed")} />;
  }

  return (
    <div className="mx-auto w-full max-w-2xl px-5 pb-16 pt-8 sm:px-10 sm:pt-12">
      <Header view={view} onView={setView} count={count} onLogout={logout} />

      {/* Both tabs stay mounted: switching never refetches, and a generated
          result / selection survives. They only unmount on logout. */}
      <div className={view === "new" ? "" : "hidden"}>
        <NewLink
          active={view === "new"}
          onCreated={(r) => {
            // An already-existing link changes nothing, so no refetch
            if (!r.is_existing) setRefreshKey((k) => k + 1);
          }}
        />
      </div>

      <div className={view === "links" ? "" : "hidden"}>
        <LinksList
          active={view === "links"}
          refreshKey={refreshKey}
          onTotal={setCount}
        />
      </div>
    </div>
  );
}
