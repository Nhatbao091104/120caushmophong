import { NextResponse } from "next/server";

// Lỗi có mã HTTP xác định — được `apiHandler` chuyển thành response JSON.
export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export function errorMessage(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

// Đọc body JSON. Body rỗng/sai định dạng trả về lỗi 400 rõ ràng thay vì để
// `req.json()` ném ra lỗi không bắt được (client sẽ nhận HTML 500).
export async function readJsonBody(
  req: Request,
): Promise<Record<string, unknown>> {
  let parsed: unknown;
  try {
    parsed = await req.json();
  } catch {
    throw new ApiError(400, "Nội dung JSON của yêu cầu không hợp lệ.");
  }
  if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new ApiError(400, "Nội dung JSON của yêu cầu phải là một đối tượng.");
  }
  return parsed as Record<string, unknown>;
}

// Bọc một route handler: mọi lỗi chưa xử lý được ghi log và trả về JSON
// (thay vì trang lỗi HTML mặc định của Next, vốn làm client vỡ khi res.json()).
export function apiHandler<Args extends unknown[]>(
  fn: (...args: Args) => Promise<Response>,
) {
  return async (...args: Args): Promise<Response> => {
    try {
      return await fn(...args);
    } catch (e) {
      if (e instanceof ApiError) {
        return NextResponse.json({ error: e.message }, { status: e.status });
      }
      const req = args[0];
      const url = req instanceof Request ? req.url : "unknown";
      console.error(`[api] Lỗi chưa xử lý khi gọi ${url}:`, e);
      return NextResponse.json(
        { error: `Lỗi máy chủ: ${errorMessage(e)}` },
        { status: 500 },
      );
    }
  };
}
