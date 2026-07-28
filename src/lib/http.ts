// Helper gọi API phía client: luôn ném ra Error có thông điệp đọc được thay vì
// vỡ ở `res.json()` khi máy chủ trả về HTML/response rỗng.
export async function requestJson<T>(
  input: RequestInfo,
  init?: RequestInit,
): Promise<T> {
  let res: Response;
  try {
    res = await fetch(input, init);
  } catch (e) {
    throw new Error(
      `Không kết nối được máy chủ: ${e instanceof Error ? e.message : "lỗi mạng"}`,
    );
  }
  const text = await res.text();
  let data: unknown = null;
  if (text.length > 0) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }
  if (!res.ok) {
    const serverMessage =
      data !== null &&
      typeof data === "object" &&
      typeof (data as { error?: unknown }).error === "string"
        ? (data as { error: string }).error
        : null;
    throw new Error(serverMessage ?? `Máy chủ báo lỗi HTTP ${res.status}.`);
  }
  if (data === null) {
    throw new Error("Máy chủ trả về dữ liệu không hợp lệ (không phải JSON).");
  }
  return data as T;
}
