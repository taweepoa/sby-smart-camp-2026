import { useEffect, useState } from "react";
import { CheckCircle2, ClipboardCheck, LogIn, AlertCircle, Save, Award, ArrowRight } from "lucide-react";
import { EVALUATION_DIMENSIONS, EVALUATION_QUESTIONS, RATING_LABELS } from "../shared/projectData";
import { isRecordCompletedForCert, isRecordSubmittedForReview } from "../shared/certificate";
import { apiFetch } from "../lib/api";
import { useAuth } from "../contexts/AuthContext";
import { AdminEvaluationMonitor } from "../components/admin/AdminEvaluationMonitor";
import type { PageRoute } from "../components/Navbar";
import type { EvaluationData, StudentInfo } from "../types/app";

type ScoreKey = (typeof EVALUATION_QUESTIONS)[number]["key"];

export function EvaluationPage({ onNavigate }: { onNavigate?: (page: PageRoute) => void }) {
  const { user, openLoginModal } = useAuth();
  const [scores, setScores] = useState<Partial<Record<ScoreKey, number>>>({});
  const [topLearning, setTopLearning] = useState("");
  const [improvementSuggestion, setImprovementSuggestion] = useState("");
  const [existing, setExisting] = useState<EvaluationData | null>(null);
  const [hasSubmittedRecord, setHasSubmittedRecord] = useState(false);
  const [isApprovedRecord, setIsApprovedRecord] = useState(false);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    if (!user?.student) return;
    setLoading(true);
    apiFetch<{ student: StudentInfo | null; evaluation: EvaluationData | null }>("/api/student/me")
      .then((res) => {
        setHasSubmittedRecord(isRecordSubmittedForReview(res.student?.submission_status));
        setIsApprovedRecord(isRecordCompletedForCert(res.student?.submission_status));
        if (res.evaluation) {
          setExisting(res.evaluation);
          const next: Partial<Record<ScoreKey, number>> = {};
          for (const q of EVALUATION_QUESTIONS) {
            next[q.key] = res.evaluation[q.key];
          }
          setScores(next);
          setTopLearning(res.evaluation.top_learning || "");
          setImprovementSuggestion(res.evaluation.improvement_suggestion || "");
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [user?.student?.student_id]);

  if (!user) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <div className="rounded-2xl border border-slate-200 bg-white p-10 shadow-sm space-y-4">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-sky-100 text-sky-700">
            <ClipboardCheck className="h-7 w-7" />
          </div>
          <h1 className="text-2xl font-bold text-blue-950">แบบประเมินผลโครงการในภาพรวม</h1>
          <p className="text-sm text-slate-600">
            กรุณาเข้าสู่ระบบด้วยบัญชี Google ของโรงเรียน (<strong>@sby.ac.th</strong>) เพื่อร่วมทำแบบประเมินโครงการ SBY Smart Camp 2026 (1 คน / 1 ชุด)
          </p>
          <button
            onClick={openLoginModal}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-900 px-6 py-3 text-sm font-semibold text-white hover:bg-blue-800 transition"
          >
            <LogIn className="h-4 w-4" /> เข้าสู่ระบบ @sby.ac.th
          </button>
        </div>
      </div>
    );
  }

  if (!user.student) {
    if (user.isAdmin) {
      return <AdminEvaluationMonitor />;
    }
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-8 space-y-2">
          <h2 className="text-lg font-bold text-amber-900">บัญชีนี้ยังไม่ได้ผูกกับทะเบียนนักเรียน</h2>
          <p className="text-sm text-amber-800">
            กรุณาติดต่อครูผู้ดูแลระบบเพื่อเพิ่มชื่อเข้าสู่ทะเบียนนักเรียน
          </p>
        </div>
      </div>
    );
  }

  const answeredCount = EVALUATION_QUESTIONS.filter((q) => (scores[q.key] || 0) >= 1).length;
  const allAnswered = answeredCount === EVALUATION_QUESTIONS.length;
  const progressPct = Math.round((answeredCount / EVALUATION_QUESTIONS.length) * 100);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!allAnswered) {
      setMessage({ type: "error", text: `กรุณาเลือกคะแนนให้ครบทั้ง ${EVALUATION_QUESTIONS.length} ข้อ (ตอบแล้ว ${answeredCount} ข้อ)` });
      return;
    }
    setSaving(true);
    setMessage(null);
    try {
      const payload: Record<string, unknown> = {
        topLearning,
        improvementSuggestion,
      };
      for (const q of EVALUATION_QUESTIONS) payload[q.key] = scores[q.key];
      const res = await apiFetch<{ evaluation: EvaluationData }>("/api/student/evaluation", {
        method: "PUT",
        body: JSON.stringify(payload),
      });
      setExisting(res.evaluation);
      setMessage({
        type: "success",
        text: "ส่งแบบประเมินโครงการเรียบร้อยแล้ว ขอบคุณสำหรับความคิดเห็นเพื่อพัฒนาโครงการครับ",
      });
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setMessage({ type: "error", text: err instanceof Error ? err.message : "ส่งแบบประเมินไม่สำเร็จ" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 space-y-6">
      <div className="rounded-2xl bg-gradient-to-r from-sky-800 to-blue-900 p-6 text-white shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2">
              <ClipboardCheck className="h-6 w-6 text-amber-300" />
              แบบประเมินผลโครงการ SBY Smart Camp 2026
            </h1>
            <p className="text-sm text-sky-100 mt-1">
              ผู้ประเมิน: {user.student.prefix}{user.student.first_name} {user.student.last_name} ({user.student.grade}/{user.student.room} · {user.student.program})
            </p>
          </div>
          {existing && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-400/20 border border-emerald-300/40 px-3.5 py-1.5 text-xs font-semibold text-emerald-100 w-fit">
              <CheckCircle2 className="h-4 w-4" /> ส่งแบบประเมินแล้ว (แก้ไขได้)
            </span>
          )}
        </div>
        <div className="mt-4">
          <div className="flex justify-between text-xs text-sky-100 mb-1">
            <span>ความคืบหน้าการประเมิน</span>
            <span>{answeredCount} / {EVALUATION_QUESTIONS.length} ข้อ ({progressPct}%)</span>
          </div>
          <div className="h-2 rounded-full bg-white/20 overflow-hidden">
            <div className="h-full bg-amber-300 transition-all duration-300" style={{ width: `${progressPct}%` }} />
          </div>
        </div>
      </div>

      {message && (
        <div
          className={`flex items-center gap-2.5 rounded-xl border px-4 py-3 text-sm ${
            message.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-rose-200 bg-rose-50 text-rose-800"
          }`}
        >
          {message.type === "success" ? <CheckCircle2 className="h-5 w-5 shrink-0" /> : <AlertCircle className="h-5 w-5 shrink-0" />}
          <span>{message.text}</span>
        </div>
      )}

      {existing && onNavigate && (
        <div
          className={`rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
            isApprovedRecord
              ? "border-amber-300 bg-gradient-to-r from-amber-50 to-yellow-50"
              : "border-indigo-200 bg-indigo-50"
          }`}
        >
          <div className="flex items-center gap-3">
            <Award className={`h-6 w-6 shrink-0 ${isApprovedRecord ? "text-amber-600" : "text-indigo-700"}`} />
            <div>
              <p className="text-sm font-bold text-slate-900">
                {isApprovedRecord
                  ? "ยอดเยี่ยม! ครูอนุมัติผ่านและคุณทำแบบประเมินครบแล้ว — ดาวน์โหลดเกียรติบัตรได้เลย"
                  : hasSubmittedRecord
                  ? "ส่งแบบประเมินและบันทึกกิจกรรมเรียบร้อยแล้ว — รอครูตรวจอนุมัติเพื่อรับเกียรติบัตร"
                  : "ส่งแบบประเมินเรียบร้อยแล้ว! ขั้นตอนถัดไป: ยืนยันส่งบันทึกกิจกรรมเพื่อให้ครูตรวจอนุมัติ"}
              </p>
              <p className="text-xs text-slate-600">
                {isApprovedRecord
                  ? "เกียรติบัตรอิเล็กทรอนิกส์พร้อมตราโรงเรียน ลายเซ็น และระดับดาวพร้อมให้ดาวน์โหลดแล้ว"
                  : "เมื่อครูตรวจอนุมัติบันทึกกิจกรรมผ่านแล้ว สามารถดาวน์โหลดเกียรติบัตรได้ที่หน้า เกียรติบัตร"}
              </p>
            </div>
          </div>
          <button
            onClick={() => onNavigate(hasSubmittedRecord ? "certificate" : "record")}
            className={`shrink-0 inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white transition ${
              isApprovedRecord ? "bg-amber-600 hover:bg-amber-700" : "bg-blue-900 hover:bg-blue-800"
            }`}
          >
            {isApprovedRecord ? "ไปรับเกียรติบัตร" : hasSubmittedRecord ? "ดูสถานะเกียรติบัตร" : "ไปบันทึกกิจกรรม"}
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {loading ? (
        <div className="rounded-2xl bg-white p-12 text-center text-sm text-slate-500 border border-slate-200">
          กำลังโหลดแบบประเมิน...
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-600 flex flex-wrap items-center justify-center gap-3 sm:gap-5">
            {[5, 4, 3, 2, 1].map((v) => (
              <span key={v}>
                <strong className="text-blue-900">{v}</strong> = {RATING_LABELS[v]}
              </span>
            ))}
          </div>

          {EVALUATION_DIMENSIONS.map((dim) => {
            const dimQuestions = EVALUATION_QUESTIONS.filter((q) => q.dimensionId === dim.id);
            return (
              <div key={dim.id} className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-sm">
                <div className="bg-slate-50 border-b border-slate-200 px-5 py-3.5">
                  <h2 className="text-sm sm:text-base font-bold text-blue-950">{dim.title}</h2>
                </div>
                <div className="divide-y divide-slate-100">
                  {dimQuestions.map((q) => (
                    <div key={q.key} className="p-4 sm:px-5 flex flex-col md:flex-row md:items-center justify-between gap-3">
                      <p className="text-sm text-slate-800">
                        <span className="font-semibold text-blue-900 mr-1.5">{q.number}.</span>
                        {q.text}
                      </p>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {[5, 4, 3, 2, 1].map((val) => {
                          const selected = scores[q.key] === val;
                          return (
                            <button
                              key={val}
                              type="button"
                              onClick={() => setScores((prev) => ({ ...prev, [q.key]: val }))}
                              title={RATING_LABELS[val]}
                              className={`flex flex-col items-center justify-center w-12 h-12 rounded-xl border text-sm font-bold transition ${
                                selected
                                  ? "border-blue-900 bg-blue-900 text-white shadow-sm scale-105"
                                  : "border-slate-200 bg-white text-slate-600 hover:border-blue-300 hover:bg-blue-50"
                              }`}
                            >
                              <span>{val}</span>
                              <span className={`text-[9px] font-normal ${selected ? "text-sky-200" : "text-slate-400"}`}>
                                {val === 5 ? "มากสุด" : val === 4 ? "มาก" : val === 3 ? "ปานกลาง" : val === 2 ? "น้อย" : "น้อยสุด"}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}

          <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm space-y-4">
            <h2 className="text-base font-bold text-blue-950">ความคิดเห็นและข้อเสนอแนะเพิ่มเติม</h2>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                สิ่งที่ได้รับหรือประทับใจมากที่สุดจากการเข้าร่วมโครงการ
              </label>
              <textarea
                rows={3}
                value={topLearning}
                onChange={(e) => setTopLearning(e.target.value)}
                placeholder="เช่น ได้ฝึกการสื่อสารกับน้องประถม เข้าใจการทำงานเป็นทีมมากขึ้น..."
                className="w-full rounded-xl border border-slate-300 p-3 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                ข้อเสนอแนะเพื่อพัฒนาโครงการ SBY Smart Camp ในปีการศึกษาถัดไป
              </label>
              <textarea
                rows={3}
                value={improvementSuggestion}
                onChange={(e) => setImprovementSuggestion(e.target.value)}
                placeholder="เช่น อยากให้เพิ่มเวลาในแต่ละฐาน หรือเพิ่มจำนวนโรงเรียนเครือข่าย..."
                className="w-full rounded-xl border border-slate-300 p-3 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving || !allAnswered}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-900 px-6 py-3 text-sm font-bold text-white shadow-sm hover:bg-blue-800 disabled:opacity-50 transition"
            >
              <Save className="h-4 w-4" />
              {saving ? "กำลังส่งข้อมูล..." : existing ? "อัปเดตแบบประเมิน" : "ส่งแบบประเมินโครงการ"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
