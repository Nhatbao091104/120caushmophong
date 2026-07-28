"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { requestJson } from "@/lib/http";

type ScenarioPart = {
  key: string;
  label: string;
  question: string;
  options: string[];
};

type Scenario = {
  id: number;
  number: number;
  title: string;
  category: string;
  description: string;
  videoUrl: string;
  parts: ScenarioPart[];
};

type Props = {
  sessionId: number;
  code: string;
  studentName: string;
  licenseClass: string;
  scenarios: Scenario[];
};

type Phase = "intro" | "playing" | "mc" | "review";

const PART_SCORE = 0.25;

export default function ExamRunner({
  sessionId,
  code,
  studentName,
  licenseClass,
  scenarios,
}: Props) {
  const router = useRouter();
  const [idx, setIdx] = useState(0);
  const [phase, setPhase] = useState<Phase>("intro");
  // answers[scenarioIdx][partIdx] = chỉ số đáp án đã chọn, null = chưa chọn
  const [answers, setAnswers] = useState<(number | null)[][]>(() =>
    scenarios.map((s) => s.parts.map(() => null)),
  );
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const currentPhaseRef = useRef<Phase>("intro");
  const scenario = scenarios[idx];

  useEffect(() => {
    currentPhaseRef.current = phase;
  }, [phase]);

  const startVideo = useCallback(() => {
    setPhase("playing");
    const v = videoRef.current;
    if (v) {
      v.currentTime = 0;
      v.play().catch((e) => {
        // Autoplay có thể bị trình duyệt chặn — user cần bấm nút lại.
        console.warn("[exam] Không tự phát được video tình huống:", e);
      });
    }
  }, []);

  // Chuyển đổi khi đổi câu
  useEffect(() => {
    setPhase("intro");
    const v = videoRef.current;
    if (v) {
      v.pause();
      try {
        v.currentTime = 0;
      } catch (e) {
        // Video chưa nạp metadata thì không tua được — không chặn luồng thi.
        console.warn("[exam] Không đặt lại được vị trí video:", e);
      }
    }
  }, [idx]);

  // Xử lý phím mũi tên trái/phải để chuyển câu
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.code === "ArrowLeft") {
        if (idx > 0) setIdx(idx - 1);
      } else if (e.code === "ArrowRight") {
        if (idx < scenarios.length - 1) setIdx(idx + 1);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [idx, scenarios.length]);

  function choosePart(partIdx: number, optionIdx: number) {
    setAnswers((prev) => {
      const next = prev.map((row) => [...row]);
      next[idx][partIdx] = optionIdx;
      return next;
    });
  }

  const currentAnswers = answers[idx] ?? [];
  const answeredCount = currentAnswers.filter((a) => a !== null).length;
  const allAnswered = scenario ? answeredCount === scenario.parts.length : false;

  function next() {
    if (idx < scenarios.length - 1) {
      setIdx(idx + 1);
    } else {
      setPhase("review");
    }
  }

  async function submitExam() {
    setSubmitting(true);
    setSubmitError(null);
    try {
      await requestJson(`/api/exam/${sessionId}/submit`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ mcAnswers: answers }),
      });
      router.push(`/exam/${sessionId}/result`);
    } catch (err) {
      // Giữ nguyên bài làm và hiển thị lý do từ máy chủ để thí sinh nộp lại.
      const msg = err instanceof Error ? err.message : "Có lỗi khi nộp bài";
      setSubmitError(msg);
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-900 text-white">
      <header className="border-b border-white/10">
        <div className="mx-auto max-w-6xl px-6 py-3 flex items-center justify-between text-sm">
          <div>
            <span className="text-blue-300">Mã đề:</span>{" "}
            <b className="font-mono">{code}</b>
          </div>
          <div>
            <span className="text-blue-300">Học viên:</span> <b>{studentName}</b>{" "}
            <span className="text-blue-300 ml-2">Hạng:</span>{" "}
            <b>{licenseClass}</b>
          </div>
          <div>
            Câu <b>{idx + 1}</b> / {scenarios.length}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-6 py-6">
        {submitError && (
          <div
            role="alert"
            className="mb-4 whitespace-pre-line rounded border border-red-400 bg-red-500/15 px-4 py-3 text-sm text-red-100"
          >
            Không nộp được bài: {submitError}
            <div className="text-red-200/80">
              Bài làm vẫn được giữ nguyên, vui lòng bấm nộp lại.
            </div>
          </div>
        )}
        {phase === "review" ? (
          <ReviewPanel
            scenarios={scenarios}
            answers={answers}
            onJump={(i) => setIdx(i)}
            onSubmit={submitExam}
            submitting={submitting}
          />
        ) : (
          <>
            <div className="mb-4 flex items-center justify-between">
              <div>
                <div className="text-xs uppercase text-blue-300">
                  {scenario.category}
                </div>
                <h2 className="text-2xl font-bold">
                  #{scenario.number}. {scenario.title}
                </h2>
              </div>
              <button
                className="text-xs px-3 py-1.5 border border-white/20 rounded hover:bg-white/10"
                onClick={() => setPhase("review")}
              >
                Xem tổng quan
              </button>
            </div>

            {/* Video thực tế từ taplaixe.vn */}
            <div className="relative rounded-xl overflow-hidden bg-black aspect-video border border-white/10 shadow-xl">
              <video
                key={scenario.id}
                ref={videoRef}
                src={scenario.videoUrl}
                className="w-full h-full object-contain bg-black"
                playsInline
                preload="auto"
                onEnded={() => {
                  if (currentPhaseRef.current === "playing") {
                    setPhase("mc");
                  }
                }}
                controls={phase === "playing"}
              />

              {/* Overlay trạng thái giới thiệu */}
              {phase === "intro" && (
                <div className="absolute inset-0 bg-black/80 flex flex-col items-center justify-center text-center p-6">
                  <div className="text-5xl mb-4">🎬</div>
                  <h3 className="text-xl font-bold">
                    Tình huống {scenario.number}
                  </h3>
                  <p className="mt-2 text-blue-200 max-w-2xl text-sm">
                    {scenario.description}
                  </p>
                  <button
                    onClick={startVideo}
                    className="mt-6 px-6 py-3 bg-yellow-400 text-slate-900 font-bold rounded-lg hover:bg-yellow-300"
                  >
                    ▶ Phát video
                  </button>
                </div>
              )}

              {/* HUD tình huống */}
              <div className="absolute top-3 left-3 text-xs bg-black/60 px-2 py-1 rounded pointer-events-none">
                TH #{scenario.number}
              </div>
            </div>

            <div className="mt-3 flex items-center justify-end">
              {phase === "playing" && (
                <button
                  onClick={() => setPhase("mc")}
                  className="text-xs px-3 py-1.5 border border-white/20 rounded hover:bg-white/10"
                >
                  Bỏ qua video, trả lời trắc nghiệm →
                </button>
              )}
            </div>

            {/* 4 câu hỏi trắc nghiệm (4 ý), mỗi ý 0,25đ */}
            {phase === "mc" && (
              <div className="mt-6 space-y-4">
                <div className="flex items-center justify-between text-white">
                  <div className="text-sm">
                    Đã trả lời:{" "}
                    <b>
                      {answeredCount}/{scenario.parts.length}
                    </b>{" "}
                    ý — tối đa {scenario.parts.length * PART_SCORE}đ cho tình
                    huống này
                  </div>
                </div>

                {scenario.parts.map((part, pIdx) => (
                  <div
                    key={part.key}
                    className="rounded-xl bg-white text-slate-900 p-5 shadow-lg"
                  >
                    <div className="flex items-center justify-between text-sm text-slate-500 mb-1">
                      <span>
                        Ý {pIdx + 1}: {part.label}
                      </span>
                      <span className="font-semibold text-blue-700">
                        {PART_SCORE.toFixed(2)} điểm
                      </span>
                    </div>
                    <div className="font-semibold text-base">
                      {part.question}
                    </div>
                    <div className="mt-3 grid gap-2">
                      {part.options.map((opt, oi) => {
                        const active = currentAnswers[pIdx] === oi;
                        return (
                          <button
                            key={oi}
                            onClick={() => choosePart(pIdx, oi)}
                            className={`text-left px-4 py-2.5 rounded-lg border-2 transition text-sm ${
                              active
                                ? "border-blue-600 bg-blue-50"
                                : "border-slate-200 hover:border-slate-400"
                            }`}
                          >
                            <b className="mr-2">
                              {String.fromCharCode(65 + oi)}.
                            </b>
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}

                <div className="flex items-center justify-end gap-2 pb-4">
                  {idx > 0 && (
                    <button
                      onClick={() => setIdx(idx - 1)}
                      className="px-4 py-2 rounded border border-white/20 text-white"
                    >
                      ← Câu trước
                    </button>
                  )}
                  <button
                    onClick={next}
                    disabled={!allAnswered}
                    className="px-5 py-2 rounded bg-blue-700 text-white font-semibold disabled:opacity-50"
                  >
                    {idx < scenarios.length - 1
                      ? "Câu tiếp theo →"
                      : "Xem tổng quan →"}
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}

function ReviewPanel({
  scenarios,
  answers,
  onJump,
  onSubmit,
  submitting,
}: {
  scenarios: Scenario[];
  answers: (number | null)[][];
  onJump: (i: number) => void;
  onSubmit: () => void;
  submitting: boolean;
}) {
  const totalParts = scenarios.reduce((sum, s) => sum + s.parts.length, 0);
  const answeredParts = answers.reduce(
    (sum, row) => sum + row.filter((a) => a !== null).length,
    0,
  );
  const notAnswered = totalParts - answeredParts;
  return (
    <div className="rounded-xl bg-white text-slate-900 p-6 shadow-lg">
      <h2 className="text-xl font-bold">Tổng quan bài thi</h2>
      <p className="text-sm text-slate-500">
        Kiểm tra lại các tình huống trước khi nộp. Chưa trả lời:{" "}
        <b>{notAnswered}</b>/{totalParts} ý.
      </p>
      <div className="mt-4 grid sm:grid-cols-2 md:grid-cols-5 gap-2">
        {scenarios.map((s, i) => {
          const row = answers[i] ?? [];
          const done = row.filter((a) => a !== null).length;
          const complete = done === s.parts.length;
          return (
            <button
              key={s.id}
              onClick={() => onJump(i)}
              className={`text-left rounded-lg p-3 border-2 ${
                complete
                  ? "border-green-500 bg-green-50"
                  : "border-amber-400 bg-amber-50"
              }`}
            >
              <div className="text-xs">Câu {i + 1} — TH #{s.number}</div>
              <div className="text-xs mt-1 text-slate-600 line-clamp-2">
                {s.title}
              </div>
              <div className="text-[11px] mt-1 font-semibold">
                {done}/{s.parts.length} ý đã chọn
              </div>
            </button>
          );
        })}
      </div>
      <div className="mt-6 flex justify-end gap-2">
        <button
          disabled={submitting}
          onClick={onSubmit}
          className="px-6 py-3 bg-blue-700 hover:bg-blue-800 text-white font-bold rounded-lg disabled:opacity-60"
        >
          {submitting ? "Đang nộp..." : "🖨️ Nộp bài & sinh phiếu điểm"}
        </button>
      </div>
    </div>
  );
}
