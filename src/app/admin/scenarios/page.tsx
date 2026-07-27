import Link from "next/link";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { scenarios } from "@/db/schema";
import { asc } from "drizzle-orm";
import { getAdminSession } from "@/lib/auth";
import { ensureSeed } from "@/lib/seed";

export const dynamic = "force-dynamic";

export default async function ScenariosPage() {
  const admin = await getAdminSession();
  if (!admin) redirect("/admin/login");
  await ensureSeed();
  const rows = await db
    .select()
    .from(scenarios)
    .orderBy(asc(scenarios.number));

  const byCat = new Map<string, typeof rows>();
  for (const r of rows) {
    if (!byCat.has(r.category)) byCat.set(r.category, [] as typeof rows);
    byCat.get(r.category)!.push(r);
  }

  return (
    <div className="min-h-screen bg-slate-100">
      <header className="bg-slate-900 text-white">
        <div className="mx-auto max-w-7xl px-6 py-3 flex items-center justify-between">
          <Link href="/admin" className="text-sm underline">
            ← Dashboard
          </Link>
          <div className="font-bold">Ngân hàng 120 tình huống mô phỏng</div>
          <div className="text-sm">
            {admin.username}
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-6 py-6 space-y-6">
        {Array.from(byCat.entries()).map(([cat, list]) => (
          <section key={cat} className="rounded-xl bg-white shadow overflow-hidden">
            <div className="px-4 py-3 border-b bg-slate-50 flex items-center justify-between">
              <h2 className="font-bold">{cat}</h2>
              <div className="text-xs text-slate-500">{list.length} câu</div>
            </div>
            <div className="divide-y">
              {list.map((s) => (
                <details key={s.id} className="px-4 py-2">
                  <summary className="cursor-pointer flex items-center justify-between">
                    <div>
                      <span className="font-mono text-xs bg-slate-100 rounded px-2 py-0.5 mr-2">
                        #{s.number}
                      </span>
                      <span className="font-medium">{s.title}</span>
                    </div>
                    <span className="text-xs text-slate-500">
                      4 ý × 0,25đ = 1đ
                    </span>
                  </summary>
                  <div className="mt-2 pl-3 border-l-2 border-slate-200 text-sm">
                    <div className="text-slate-600 italic">{s.description}</div>
                    {s.parts.map((p) => (
                      <div key={p.key} className="mt-3">
                        <div className="font-semibold">
                          <span className="text-xs uppercase text-blue-700 mr-1">
                            {p.label}:
                          </span>
                          {p.question}
                        </div>
                        <ol className="pl-4">
                          {p.options.map((opt, i) => (
                            <li
                              key={i}
                              className={
                                i === p.correctIndex
                                  ? "font-bold text-green-700"
                                  : ""
                              }
                            >
                              {String.fromCharCode(65 + i)}. {opt}
                              {i === p.correctIndex && "  ✓"}
                            </li>
                          ))}
                        </ol>
                      </div>
                    ))}
                    <div className="mt-2 text-xs text-slate-600">
                      Giải thích: {s.explanation}
                    </div>
                  </div>
                </details>
              ))}
            </div>
          </section>
        ))}
      </main>
    </div>
  );
}
