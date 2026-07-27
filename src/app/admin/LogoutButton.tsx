"use client";
import { useRouter } from "next/navigation";

export default function LogoutButton() {
  const router = useRouter();
  return (
    <button
      onClick={async () => {
        await fetch("/api/admin/logout", { method: "POST" });
        router.push("/admin/login");
        router.refresh();
      }}
      className="text-sm px-3 py-1.5 rounded bg-white/10 border border-white/20 hover:bg-white/20"
    >
      Đăng xuất
    </button>
  );
}
