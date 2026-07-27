"use client";

export default function PrintButton({ label }: { label: string }) {
  return (
    <button
      onClick={() => window.print()}
      className="px-4 py-2 rounded bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold shadow"
    >
      {label}
    </button>
  );
}
