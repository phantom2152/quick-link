export const PAGE_SIZE = 50;

export type LinkItem = {
  id: string;
  original_url: string;
  content_type: string | null;
  content_length: string | null;
  filename: string | null;
  created_at: number; // unix seconds
};

export type ListResponse = {
  urls: LinkItem[];
  total: number;
  page: number;
  limit: number;
  pages: number;
};

export type CreateResponse = {
  success: true;
  id: string;
  download_url: string;
  is_existing?: true;
  metadata: {
    content_type: string | null;
    content_length: string | null;
    filename: string;
  };
};

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

// App registers this so any 401 sends the user back to the login screen
let onUnauthorized: (() => void) | null = null;
export function setUnauthorizedHandler(fn: (() => void) | null) {
  onUnauthorized = fn;
}

async function request<T>(
  path: string,
  method = "GET",
  json?: unknown,
): Promise<T> {
  const res = await fetch(path, {
    method,
    headers: json === undefined ? undefined : { "Content-Type": "application/json" },
    body: json === undefined ? undefined : JSON.stringify(json),
  });
  const data = await res.json().catch(() => null);

  if (res.status === 401 && path !== "/api/login") onUnauthorized?.();
  if (!res.ok) {
    const message =
      (data as { error?: string } | null)?.error ??
      `Request failed (${res.status})`;
    throw new ApiError(message, res.status);
  }
  return data as T;
}

export const api = {
  me: () => request<{ authenticated: true }>("/api/me"),
  login: (password: string) =>
    request<{ success: true }>("/api/login", "POST", { password }),
  logout: () => request<{ success: true }>("/api/logout", "POST"),

  createLink: (url: string) =>
    request<CreateResponse>("/api/create", "POST", { url }),

  listLinks: ({
    q = "",
    page = 1,
    limit = PAGE_SIZE,
  }: { q?: string; page?: number; limit?: number } = {}) => {
    const params = new URLSearchParams({
      page: String(page),
      limit: String(limit),
    });
    if (q) params.set("q", q);
    return request<ListResponse>(`/api/urls?${params}`);
  },

  // The server accepts at most 100 ids per call
  deleteLinks: async (ids: string[]) => {
    for (let i = 0; i < ids.length; i += 100) {
      await request("/api/urls/delete", "POST", { ids: ids.slice(i, i + 100) });
    }
  },
};
