import { Fragment, useEffect, useRef, useState } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
} from "recharts";
import { Users, CheckCircle2, ClipboardCheck, Star, FileDown, Loader2, Printer, Filter } from "lucide-react";
import { GRADES, PROGRAMS, TARGET_SCHOOL_NAMES } from "../shared/projectData";
import { apiFetch } from "../lib/api";
import { exportA4PagesToPdf } from "../utils/pdfGenerator";
import { ProjectSummaryPdfView } from "../components/pdf/PdfTemplates";
import type { DashboardSummary } from "../types/app";

export function DashboardPage() {
  const [data, setData] = useState<DashboardSummary | null>(null);
  const [program, setProgram] = useState("all");
  const [grade, setGrade] = useState("all");
  const [room, setRoom] = useState("all");
  const [targetSchool, setTargetSchool] = useState("all");
  const [loading, setLoading] = useState(true);
  const [pdfProgress, setPdfProgress] = useState<string | null>(null);
  const pdfRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (program !== "all") params.set("program", program);
        if (grade !== "all") params.set("grade", grade);
        if (room !== "all") params.set("room", room);
        if (targetSchool !== "all") params.set("targetSchool", targetSchool);
        const res = await apiFetch<DashboardSummary>(`/api/dashboard/summary?${params.toString()}`);
        if (active) setData(res);
      } catch {
        // leave previous data
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [program, grade, room, targetSchool]);

  const handleExportPdf = async () => {
    if (!data || !pdfRef.current) return;
    setPdfProgress("กำลังเตรียมเอกสารสรุปผลโครงการ...");
    try {
      await exportA4PagesToPdf(pdfRef.current, "SBY_SmartCamp_2026_สรุปผลโครงการ.pdf", (cur, total) => {
        setPdfProgress(`กำลังสร้างไฟล์ PDF หน้า ${cur} จาก ${total}...`);
      });
    } finally {
      setPdfProgress(null);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 no-print">
        <div>
          <h1 className="text-2xl font-bold text-blue-950">แดชบอร์ดสรุปผลโครงการ SBY Smart Camp 2026</h1>
          <p className="text-sm text-slate-600">ติดตามความก้าวหน้าการบันทึกข้อมูลนักเรียน ผลการประเมินโครงการ และดาวน์โหลดเอกสารสรุปโครงการ</p>
        </div>
        <div className="flex gap-2 shrink-0">
          <button
            disabled={!data}
            onClick={() => void handleExportPdf()}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-900 px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-blue-800 disabled:opacity-50 transition"
          >
            <FileDown className="h-4 w-4" />
            ดาวน์โหลดสรุปโครงการ PDF
          </button>
          <button
            disabled={!data}
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
            title="พิมพ์รายงาน"
          >
            <Printer className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm flex flex-wrap items-center gap-3 no-print">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600">
          <Filter className="h-4 w-4" /> ตัวกรอง:
        </span>
        <select
          value={program}
          onChange={(e) => setProgram(e.target.value)}
          className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm"
        >
          <option value="all">ทุกแผนการเรียน</option>
          {PROGRAMS.map((p) => (
            <option key={p.code} value={p.code}>{p.name}</option>
          ))}
        </select>
        <select
          value={grade}
          onChange={(e) => setGrade(e.target.value)}
          className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm"
        >
          <option value="all">ทุกระดับชั้น</option>
          {GRADES.map((g) => (
            <option key={g} value={g}>{g}</option>
          ))}
        </select>
        <select
          value={room}
          onChange={(e) => setRoom(e.target.value)}
          className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm"
        >
          <option value="all">ทุกห้องเรียน</option>
          {(data?.filters.availableRooms || []).map((r) => (
            <option key={r} value={r}>ห้อง {r}</option>
          ))}
        </select>
        <select
          value={targetSchool}
          onChange={(e) => setTargetSchool(e.target.value)}
          className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm"
        >
          <option value="all">ทุกโรงเรียนเครือข่าย (4 แห่ง)</option>
          {TARGET_SCHOOL_NAMES.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
      </div>

      {pdfProgress && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm no-print">
          <div className="rounded-2xl bg-white p-6 shadow-2xl flex items-center gap-3 text-sm font-semibold text-blue-950">
            <Loader2 className="h-5 w-5 animate-spin text-blue-700" />
            <span>{pdfProgress}</span>
          </div>
        </div>
      )}

      {loading || !data ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-16 text-center text-sm text-slate-500">
          กำลังประมวลผลข้อมูลแดชบอร์ด...
        </div>
      ) : (
        <div className="space-y-6 no-print">
          {/* KPI Cards */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500">นักเรียนทั้งหมด (ตามตัวกรอง)</span>
                <Users className="h-5 w-5 text-blue-700" />
              </div>
              <p className="text-3xl font-bold text-blue-950 mt-2">{data.submissions.overall.total}</p>
              <p className="text-xs text-slate-500 mt-1">
                ยังไม่เริ่ม {data.submissions.overall.notStarted} · ฉบับร่าง {data.submissions.overall.draft}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500">ส่งบันทึกกิจกรรมแล้ว</span>
                <CheckCircle2 className="h-5 w-5 text-emerald-600" />
              </div>
              <p className="text-3xl font-bold text-emerald-700 mt-2">
                {data.submissions.overall.completed}{" "}
                <span className="text-base font-medium text-slate-400">({data.submissions.overall.completionPercent}%)</span>
              </p>
              <p className="text-xs text-slate-500 mt-1">เป้าตัวชี้วัดโครงการ: 100% (ตรวจแล้ว {data.submissions.overall.reviewed})</p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500">ผู้ตอบแบบประเมินโครงการ</span>
                <ClipboardCheck className="h-5 w-5 text-sky-600" />
              </div>
              <p className="text-3xl font-bold text-sky-700 mt-2">
                {data.evaluationCount}{" "}
                <span className="text-base font-medium text-slate-400">({data.submissions.overall.evaluatedPercent}%)</span>
              </p>
              <p className="text-xs text-slate-500 mt-1">ประเมิน 5 ด้าน รวม 15 ข้อคำถาม</p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500">ความพึงพอใจเฉลี่ยรวม</span>
                <Star className="h-5 w-5 text-amber-500" />
              </div>
              <p className="text-3xl font-bold text-amber-600 mt-2">
                {data.evaluations.overall.count ? data.evaluations.overall.mean.toFixed(2) : "—"}
                <span className="text-base font-medium text-slate-400"> / 5.00</span>
              </p>
              <p className="text-xs mt-1">
                <span
                  className={`font-semibold ${
                    data.kpiTargets.satisfactionActual >= data.kpiTargets.satisfactionTarget
                      ? "text-emerald-700"
                      : "text-amber-700"
                  }`}
                >
                  ระดับดีขึ้นไป {data.evaluations.overall.satisfiedPercent}%
                </span>{" "}
                (เป้า ≥ {data.kpiTargets.satisfactionTarget}%)
              </p>
            </div>
          </div>

          {/* Charts */}
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="text-base font-bold text-blue-950 mb-4">
                ความก้าวหน้าการบันทึกข้อมูลแยกตามโรงเรียนเครือข่าย
              </h2>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.submissions.bySchool}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    <Bar dataKey="completed" name="ส่งแล้ว/ตรวจแล้ว" stackId="a" fill="#059669" radius={[0, 0, 0, 0]} />
                    <Bar dataKey="draft" name="ฉบับร่าง" stackId="a" fill="#f59e0b" />
                    <Bar dataKey="notStarted" name="ยังไม่เริ่ม" stackId="a" fill="#cbd5e1" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="text-base font-bold text-blue-950 mb-4">
                คะแนนเฉลี่ยผลการประเมินแยก 5 ด้าน
              </h2>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <RadarChart data={data.evaluations.dimensions}>
                    <PolarGrid />
                    <PolarAngleAxis dataKey="shortTitle" tick={{ fontSize: 11 }} />
                    <PolarRadiusAxis domain={[0, 5]} tick={{ fontSize: 10 }} />
                    <Radar name="ค่าเฉลี่ย" dataKey="mean" stroke="#1e3a8a" fill="#3b82f6" fillOpacity={0.45} />
                    <Tooltip />
                  </RadarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Program Breakdown */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-base font-bold text-blue-950 mb-3">สรุปความก้าวหน้าแยกตามแผนการเรียน</h2>
            <div className="grid gap-4 md:grid-cols-3">
              {data.submissions.byProgram.map((p) => (
                <div key={p.key} className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-blue-950">{p.label}</span>
                    <span className="text-xs font-semibold text-emerald-700">{p.completionPercent}%</span>
                  </div>
                  <div className="h-2.5 rounded-full bg-slate-200 overflow-hidden">
                    <div className="h-full bg-emerald-600 transition-all" style={{ width: `${p.completionPercent}%` }} />
                  </div>
                  <p className="text-xs text-slate-600">
                    ส่งแล้ว {p.completed}/{p.total} คน · ประเมินแล้ว {p.evaluated} คน ({p.evaluatedPercent}%)
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Detailed 15-item Evaluation Table */}
          <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
            <div className="border-b border-slate-200 bg-slate-50 px-5 py-3.5">
              <h2 className="text-base font-bold text-blue-950">
                ตารางวิเคราะห์ผลการประเมินโครงการรายด้านและรายข้อ (N = {data.evaluationCount})
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] text-sm border-collapse">
                <thead>
                  <tr className="bg-blue-900 text-white text-xs">
                    <th className="px-3 py-2.5 w-12">ข้อ</th>
                    <th className="px-4 py-2.5 text-left">รายการประเมิน</th>
                    <th className="px-3 py-2.5 w-24">ค่าเฉลี่ย (x̄)</th>
                    <th className="px-3 py-2.5 w-20">S.D.</th>
                    <th className="px-3 py-2.5 w-28">ดีขึ้นไป (%)</th>
                    <th className="px-3 py-2.5 w-28">ระดับคุณภาพ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.evaluations.dimensions.map((dim) => (
                    <Fragment key={`d-${dim.id}`}>
                      <tr className="bg-slate-100 font-semibold text-blue-950">
                        <td colSpan={2} className="px-4 py-2">{dim.title}</td>
                        <td className="px-3 py-2 text-center">{dim.count ? dim.mean.toFixed(2) : "-"}</td>
                        <td className="px-3 py-2 text-center">{dim.count ? dim.sd.toFixed(2) : "-"}</td>
                        <td className="px-3 py-2 text-center">{dim.count ? `${dim.satisfiedPercent}%` : "-"}</td>
                        <td className="px-3 py-2 text-center text-xs">{dim.qualityLabel}</td>
                      </tr>
                      {data.evaluations.items
                        .filter((i) => i.dimensionId === dim.id)
                        .map((item) => (
                          <tr key={item.key} className="hover:bg-slate-50">
                            <td className="px-3 py-2 text-center text-slate-500">{item.number}</td>
                            <td className="px-4 py-2 text-slate-800">{item.text}</td>
                            <td className="px-3 py-2 text-center font-medium">{item.count ? item.mean.toFixed(2) : "-"}</td>
                            <td className="px-3 py-2 text-center text-slate-600">{item.count ? item.sd.toFixed(2) : "-"}</td>
                            <td className="px-3 py-2 text-center">{item.count ? `${item.satisfiedPercent}%` : "-"}</td>
                            <td className="px-3 py-2 text-center text-xs text-slate-700">{item.qualityLabel}</td>
                          </tr>
                        ))}
                    </Fragment>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Qualitative Reflections */}
          {data.reflections.length > 0 && (
            <div className="grid gap-4 md:grid-cols-2">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <h3 className="text-sm font-bold text-teal-800 mb-3">สิ่งที่ได้รับ / ความประทับใจเด่นจากนักเรียน</h3>
                <ul className="space-y-2 text-sm text-slate-700">
                  {data.reflections.filter((r) => r.topLearning).slice(0, 6).map((r, i) => (
                    <li key={i} className="rounded-xl bg-teal-50/70 border border-teal-100 p-3">
                      <p>{r.topLearning}</p>
                      <p className="text-[11px] text-teal-700 mt-1">{r.program} · {r.grade} · {r.targetSchool.replace("โรงเรียน", "รร.")}</p>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <h3 className="text-sm font-bold text-amber-800 mb-3">ข้อเสนอแนะเพื่อพัฒนาครั้งต่อไป</h3>
                <ul className="space-y-2 text-sm text-slate-700">
                  {data.reflections.filter((r) => r.improvementSuggestion).slice(0, 6).map((r, i) => (
                    <li key={i} className="rounded-xl bg-amber-50/70 border border-amber-100 p-3">
                      <p>{r.improvementSuggestion}</p>
                      <p className="text-[11px] text-amber-700 mt-1">{r.program} · {r.grade} · {r.targetSchool.replace("โรงเรียน", "รร.")}</p>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Off-screen / Print-only Summary PDF */}
      {data && (
        <div
          ref={pdfRef}
          className="print-only-container"
          style={{ position: "fixed", left: "-10000px", top: 0, width: "794px", zIndex: -1 }}
        >
          <ProjectSummaryPdfView data={data} />
        </div>
      )}
    </div>
  );
}
