"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { requestJson } from "@/lib/http";

export default function LogoutButton() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="flex items-center gap-2">
      {error && (
        <span className="text-xs text-red-300 max-w-xs" role="alert">
          {error}
        </span>
      )}
      <button
        onClick={async () => {
          setError(null);
          try {
            await requestJson("/api/admin/logout", { method: "POST" });
          } catch (e) {
            // Không điều hướng khi cookie phiên chưa thực sự bị xóa.
            setError(
              `Không đăng xuất được: ${e instanceof Error ? e.message : "lỗi"}`,
            );
            return;
          }
          router.push("/admin/login");
          router.refresh();
        }}
        className="text-sm px-3 py-1.5 rounded bg-white/10 border border-white/20 hover:bg-white/20"
      >
        Đăng xuất
      </button>
    </div>
  );
}
