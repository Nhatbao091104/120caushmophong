// Tiện ích gọi API dùng chung cho các component phía client, gom lại phần
// dựng request (JSON header, serialize body) và xử lý lỗi lặp đi lặp lại.

export type ApiOptions = {
  method?: string;
  json?: unknown; // nếu có, tự set content-type application/json và JSON.stringify
  body?: BodyInit;
  headers?: Record<string, string>;
};

export function apiFetch(url: string, options: ApiOptions = {}): Promise<Response> {
  const { method = "GET", json, body, headers = {} } = options;
  const finalHeaders: Record<string, string> = { ...headers };
  let finalBody = body;
  if (json !== undefined) {
    finalHeaders["content-type"] = "application/json";
    finalBody = JSON.stringify(json);
  }
  return fetch(url, { method, headers: finalHeaders, body: finalBody });
}

// Gọi API, parse JSON và ném Error(data.error || errorMessage) nếu response !ok.
export async function apiJson<T = unknown>(
  url: string,
  options: ApiOptions & { errorMessage?: string } = {},
): Promise<T> {
  const { errorMessage, ...rest } = options;
  const res = await apiFetch(url, rest);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = (data as { error?: string })?.error;
    throw new Error(err || errorMessage || "Đã xảy ra lỗi");
  }
  return data as T;
}
