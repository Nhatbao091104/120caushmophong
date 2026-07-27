import Link from "next/link";
import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/auth";
import { ensureSeed } from "@/lib/seed";
import LoginForm from "./LoginForm";

export const dynamic = "force-dynamic";

export default async function AdminLoginPage() {
  await ensureSeed();
  const session = await getAdminSession();
  if (session) redirect("/admin");
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 to-blue-900 text-white flex items-center justify-center p-6">
      <div className="w-full max-w-md rounded-2xl bg-white text-slate-900 shadow-2xl p-8">
        <div className="text-center">
          <div className="text-4xl">🛡️</div>
          <h1 className="text-2xl font-bold mt-2">
            Đăng nhập máy chủ quản trị
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Dành cho cán bộ vận hành trung tâm sát hạch
          </p>
        </div>
        <div className="mt-6">
          <LoginForm />
        </div>
        <div className="mt-6 text-center text-xs text-slate-500">
          <Link href="/" className="underline">
            ← Về trang chủ
          </Link>
        </div>
      </div>
    </div>
  );
}
