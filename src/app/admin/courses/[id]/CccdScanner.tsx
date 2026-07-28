"use client";
import { useEffect, useRef, useState } from "react";
import type { Html5Qrcode } from "html5-qrcode";

export default function CccdScanner({
  onResult,
}: {
  onResult: (text: string) => void;
}) {
  const containerId = "cccd-scanner-region";
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scannerRef = useRef<Html5Qrcode | null>(null);

  useEffect(() => {
    return () => {
      // Cleanup khi unmount
      if (scannerRef.current) {
        scannerRef.current
          .stop()
          .catch((e) => {
            console.warn("[cccd] Không dừng được camera khi rời trang:", e);
          })
          .finally(() => {
            scannerRef.current?.clear();
            scannerRef.current = null;
          });
      }
    };
  }, []);

  async function start() {
    setError(null);
    try {
      const mod = await import("html5-qrcode");
      const Html5QrcodeClass = mod.Html5Qrcode;
      if (!scannerRef.current) {
        scannerRef.current = new Html5QrcodeClass(containerId);
      }
      await scannerRef.current.start(
        { facingMode: "environment" },
        {
          fps: 10,
          qrbox: { width: 260, height: 260 },
          aspectRatio: 1,
        },
        (decoded: string) => {
          // Đọc thành công
          scannerRef.current
            ?.stop()
            .catch((e) => {
              // Không dừng được camera thì vẫn phải dùng kết quả vừa quét được,
              // nhưng phải báo cho người dùng biết camera còn đang bật.
              console.error("[cccd] Không dừng được camera sau khi quét:", e);
              setError(
                `Không tắt được camera: ${e instanceof Error ? e.message : "lỗi không rõ"}`,
              );
            })
            .finally(() => {
              setRunning(false);
              onResult(decoded);
            });
        },
        () => {
          /* mỗi frame không có kết quả, bỏ qua */
        },
      );
      setRunning(true);
    } catch (e) {
      setError(
        `Không mở được camera: ${
          e instanceof Error ? e.message : "lỗi không rõ"
        }`,
      );
      setRunning(false);
    }
  }

  async function stop() {
    try {
      if (scannerRef.current) {
        await scannerRef.current.stop();
        scannerRef.current.clear();
      }
    } catch (e) {
      console.error("[cccd] Không dừng được camera:", e);
      setError(
        `Không tắt được camera: ${e instanceof Error ? e.message : "lỗi không rõ"}`,
      );
    }
    setRunning(false);
  }

  return (
    <div>
      <div
        id={containerId}
        className="w-full aspect-square bg-slate-900 rounded overflow-hidden border border-slate-300"
      />
      <div className="mt-2 flex gap-2">
        {!running ? (
          <button
            onClick={start}
            className="px-4 py-2 bg-green-700 text-white rounded font-semibold hover:bg-green-800"
          >
            📷 Bật camera quét
          </button>
        ) : (
          <button
            onClick={stop}
            className="px-4 py-2 bg-slate-700 text-white rounded font-semibold hover:bg-slate-800"
          >
            ⏹ Dừng camera
          </button>
        )}
      </div>
      {error && (
        <div className="mt-2 text-xs text-red-700 bg-red-50 border border-red-200 rounded px-2 py-1">
          {error}
        </div>
      )}
    </div>
  );
}
