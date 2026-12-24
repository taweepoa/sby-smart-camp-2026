import { useEffect, useState } from "react";
import * as XLSX from "xlsx";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";
import {
  ClipboardCheck,
  Search,
  Download,
  RefreshCw,
  CheckCircle2,
  Clock,
  Users,
  Sparkles,
  Eye,
  X,
  AlertCircle,
} from "lucide-react";
import {
  EVALUATION_DIMENSIONS,
  EVALUATION_QUESTIONS,
  GRADES,
  PROGRAM_MAP,
  PROGRAMS,
  RATING_LABELS,
  TARGET_SCHOOL_NAMES,
} from "../../shared/projectData";
import { apiFetch } from "../../lib/api";
import { formatThaiDateTime } from "../../utils/pdfGenerator";
import type { AdminStudentEvaluationRow, DashboardSummary } from "../../types/app";

export function AdminEvaluationMonitor() {
  const [rows, setRows] = useState<AdminStudentEvaluationRow[]>([]);
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [availableRooms, setAvailableRooms] = useState<string[]>([]);
  const [counts, setCounts] = useState({ total: 0, evaluated: 0, pending: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [search, setSearch] = useState("");
  const [filterProgram, setFilterProgram] = useState("all");
  const [filterGrade, setFilterGrade] = useState("all");
  const [filterRoom, setFilterRoom] = useState("all");
  const [filterSchool, setFilterSchool] = useState("all");
  const [evalStatus, setEvalStatus] = useState<"all" | "evaluated" | "pending">("all");

  // Detail modal for one student's evaluation
  const [detailRow, setDetailRow] = useState<AdminStudentEvaluationRow | null>(null);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const evalParams = new URLSearchParams();
      if (search.trim()) evalParams.set("search", search.trim());
      if (filterProgram !== "all") evalParams.set("program", filterProgram);
      if (filterGrade !== "all") evalParams.set("grade", filterGrade);
      if (filterRoom !== "all") evalParams.set("room", filterRoom);
      if (filterSchool !== "all") evalParams.set("targetSchool", filterSchool);
      if (evalStatus !== "all") evalParams.set("evalStatus", evalStatus);

      const dashParams = new URLSearchParams();
      if (filterProgram !== "all") dashParams.set("program", filterProgram);
      if (filterGrade !== "all") dashParams.set("grade", filterGrade);
      if (filterRoom !== "all") dashParams.set("room", filterRoom);
      if (filterSchool !== "all") dashParams.set("targetSchool", filterSchool);

      const [evalRes, dashRes] = await Promise.all([
        apiFetch<{
          students: AdminStudentEvaluationRow[];
          availableRooms: string[];
          counts: { total: number; evaluated: number; pending: number };
        }>(`/api/admin/evaluations?${evalParams.toString()}`),
        apiFetch<DashboardSummary>(`/api/dashboard/summary?${dashParams.toString()}`),
      ]);

      setRows(evalRes.students);
      setAvailableRooms(evalRes.availableRooms);
      setCounts(evalRes.counts);
      setSummary(dashRes);
    } catch (err) {
      setError(err instanceof Error ? err.message : "โหลดข้อมูลการประเมินไม่สำเร็จ");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const t = setTimeout(() => {
      void loadData();
    }, 150);
    return () => clearTimeout(t);
  }, [search, filterProgram, filterGrade, filterRoom, filterSchool, evalStatus]);

  const handleExportExcel = () => {
    const exportRows = rows.map((r) => ({
      รหัสนักเรียน: r.student_id,
      คำนำหน้า: r.prefix,
      ชื่อ: r.first_name,
      นามสกุล: r.last_name,
      ระดับชั้น: r.grade,
      ห้อง: r.room,
      แผนการเรียน: r.program,
      โรงเรียนเครือข่าย: r.target_school,
      สถานะการประเมิน: r.has_evaluated === 1 ? "ประเมินแล้ว" : "ยังไม่ประเมิน",
      คะแนนเฉลี่ยรวม: r.avg_score != null ? Number(r.avg_score).toFixed(2) : "-",
      สิ่งที่ได้รับประทับใจ: r.top_learning || "",
      ข้อเสนอแนะ: r.improvement_suggestion || "",
      วันที่ส่งประเมิน: r.eval_submitted_at ? formatThaiDateTime(r.eval_submitted_at) : "-",
    }));
    const ws = XLSX.utils.json_to_sheet(exportRows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Evaluations");
    XLSX.writeFile(wb, "ติดตามการประเมินโครงการ_SBY_SmartCamp_2026.xlsx");
  };

  const overallSub = summary?.submissions.overall;
  const overallEval = summary?.evaluations.overall;
  const dimChartData = (summary?.evaluations.dimensions || []).map((d, idx) => ({
    name: `ด้านที่ ${idx + 1}`,
    fullTitle: d.title,
    ค่าเฉลี่ย: d.count ? Number(d.mean.toFixed(2)) : 0,
  }));

  const evaluatedPct =
    overallSub && overallSub.total > 0 ? Math.round((overallSub.evaluated / overallSub.total) * 100) : 0;
  const pendingCount = overallSub ? overallSub.total - overallSub.evaluated : counts.pending;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      {/* Header Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-sky-900 via-blue-900 to-indigo-900 p-6 text-white shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-0.5 text-[11px] font-semibold text-amber-200">
              มุมมองครูผู้ดูแลระบบ (Admin)
            </span>
            <h1 className="text-2xl font-bold mt-1.5 flex items-center gap-2">
              <ClipboardCheck className="h-6 w-6 text-amber-300" />
              ตรวจสอบและสรุปผลการประเมินโครงการของนักเรียน
            </h1>
            <p className="text-sm text-sky-100 mt-1">
              กรองตามห้องเรียน แผนการเรียน หรือโรงเรียนเครือข่ายที่รับผิดชอบ เพื่อตรวจรายชื่อผู้ประเมินแล้ว/ยังไม่ประเมิน พร้อมแดชบอร์ดสรุปคะแนน
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={handleExportExcel}
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-4 py-2 text-xs font-bold text-blue-950 hover:bg-amber-300 transition"
            >
              <Download className="h-4 w-4" /> ส่งออก Excel ({rows.length} คน)
            </button>
            <button
              onClick={() => void loadData()}
              className="inline-flex items-center gap-1 rounded-xl border border-white/25 px-3 py-2 text-xs text-sky-100 hover:bg-white/15 transition"
              title="รีเฟรชข้อมูล"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            </button>
          </div>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          <AlertCircle className="h-5 w-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Evaluation Summary KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <button
          onClick={() => setEvalStatus("all")}
          className="text-left rounded-2xl border border-slate-200 bg-white p-5 shadow-sm hover:border-blue-300 transition"
        >
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-slate-500">นักเรียนตามตัวกรอง</p>
            <Users className="h-5 w-5 text-blue-700" />
          </div>
          <p className="text-3xl font-bold text-blue-950 mt-2">{overallSub?.total ?? counts.total}</p>
          <p className="text-xs text-slate-500 mt-1">ในห้อง/กลุ่มที่เลือก</p>
        </button>

        <button
          onClick={() => setEvalStatus("evaluated")}
          className={`text-left rounded-2xl border p-5 shadow-sm transition ${
            evalStatus === "evaluated"
              ? "border-emerald-500 bg-emerald-50 ring-2 ring-emerald-200"
              : "border-emerald-200 bg-white hover:border-emerald-400"
          }`}
        >
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-emerald-700">ประเมินโครงการแล้ว</p>
            <CheckCircle2 className="h-5 w-5 text-emerald-600" />
          </div>
          <p className="text-3xl font-bold text-emerald-900 mt-2">{overallSub?.evaluated ?? counts.evaluated}</p>
          <p className="text-xs text-emerald-700 mt-1">คิดเป็น {evaluatedPct}% ของกลุ่มที่เลือก</p>
        </button>

        <button
          onClick={() => setEvalStatus("pending")}
          className={`text-left rounded-2xl border p-5 shadow-sm transition ${
            evalStatus === "pending"
              ? "border-amber-500 bg-amber-50 ring-2 ring-amber-200"
              : "border-amber-200 bg-white hover:border-amber-400"
          }`}
        >
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-amber-800">ยังไม่ประเมินโครงการ</p>
            <Clock className="h-5 w-5 text-amber-600" />
          </div>
          <p className="text-3xl font-bold text-amber-900 mt-2">{pendingCount}</p>
          <p className="text-xs text-amber-700 mt-1">คลิกเพื่อดูรายชื่อสำหรับติดตาม</p>
        </button>

        <div className="rounded-2xl border border-indigo-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-indigo-700">คะแนนความพึงพอใจเฉลี่ย</p>
            <Sparkles className="h-5 w-5 text-indigo-600" />
          </div>
          <p className="text-3xl font-bold text-indigo-950 mt-2">
            {overallEval?.count ? overallEval.mean.toFixed(2) : "—"}
            <span className="text-sm font-normal text-slate-400"> / 5</span>
          </p>
          <p className="text-xs text-indigo-700 mt-1">
            {overallEval?.count
              ? `${overallEval.qualityLabel} · ดีขึ้นไป ${overallEval.satisfiedPercent}%`
              : "ยังไม่มีผู้ตอบในกลุ่มนี้"}
          </p>
        </div>
      </div>

      {/* Evaluation Dashboard: 5 Dimensions Chart + Stats Table */}
      {summary && (
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="lg:col-span-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-sm font-bold text-blue-950 mb-3">คะแนนเฉลี่ยความพึงพอใจทั้ง 5 ด้าน (ตามตัวกรอง)</h2>
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={dimChartData} margin={{ top: 8, right: 16, left: -12, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis domain={[0, 5]} ticks={[0, 1, 2, 3, 4, 5]} tick={{ fontSize: 11 }} />
                  <Tooltip
                    formatter={(value) => [`${Number(value || 0).toFixed(2)} / 5.00`, "ค่าเฉลี่ย"]}
                    labelFormatter={(_, payload) => payload?.[0]?.payload?.fullTitle || ""}
                  />
                  <Bar dataKey="ค่าเฉลี่ย" fill="#1d4ed8" radius={[6, 6, 0, 0]} maxBarSize={44} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="lg:col-span-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm overflow-x-auto">
            <h2 className="text-sm font-bold text-blue-950 mb-3">สรุปผลประเมินรายด้าน (N = {summary.evaluationCount})</h2>
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-slate-100 text-slate-600 border-b border-slate-200">
                  <th className="px-2.5 py-2 text-left font-semibold">ด้านการประเมิน</th>
                  <th className="px-2 py-2 font-semibold text-center">เฉลี่ย</th>
                  <th className="px-2 py-2 font-semibold text-center">S.D.</th>
                  <th className="px-2 py-2 font-semibold text-center">ดีขึ้นไป</th>
                  <th className="px-2 py-2 font-semibold text-center">แปลผล</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {summary.evaluations.dimensions.map((d) => (
                  <tr key={d.id}>
                    <td className="px-2.5 py-2 text-slate-800 font-medium">{d.title}</td>
                    <td className="px-2 py-2 text-center font-bold text-blue-900">
                      {d.count ? d.mean.toFixed(2) : "—"}
                    </td>
                    <td className="px-2 py-2 text-center text-slate-500">{d.count ? d.sd.toFixed(2) : "—"}</td>
                    <td className="px-2 py-2 text-center text-emerald-700 font-semibold">
                      {d.count ? `${d.satisfiedPercent}%` : "—"}
                    </td>
                    <td className="px-2 py-2 text-center">{d.qualityLabel}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="space-y-3">
        {/* Filter Bar */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-6">
            <div className="relative lg:col-span-2">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="ค้นหารหัสนักเรียน หรือชื่อ–สกุล..."
                className="w-full rounded-xl border border-slate-300 pl-9 pr-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              />
            </div>
            <select
              value={filterProgram}
              onChange={(e) => setFilterProgram(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="all">ทุกแผนการเรียน</option>
              {PROGRAMS.map((p) => (
                <option key={p.code} value={p.code}>{p.name}</option>
              ))}
            </select>
            <select
              value={filterGrade}
              onChange={(e) => setFilterGrade(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="all">ทุกระดับชั้น</option>
              {GRADES.map((g) => (
                <option key={g} value={g}>{g}</option>
              ))}
            </select>
            <select
              value={filterRoom}
              onChange={(e) => setFilterRoom(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="all">ทุกห้องเรียน</option>
              {availableRooms.map((r) => (
                <option key={r} value={r}>ห้อง {r}</option>
              ))}
            </select>
            <select
              value={evalStatus}
              onChange={(e) => setEvalStatus(e.target.value as "all" | "evaluated" | "pending")}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="all">ทุกสถานะการประเมิน</option>
              <option value="evaluated">ประเมินแล้ว</option>
              <option value="pending">ยังไม่ประเมิน</option>
            </select>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <select
              value={filterSchool}
              onChange={(e) => setFilterSchool(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs"
            >
              <option value="all">ทุกโรงเรียนเครือข่าย (4 แห่ง)</option>
              {TARGET_SCHOOL_NAMES.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
            {(search || filterProgram !== "all" || filterGrade !== "all" || filterRoom !== "all" || filterSchool !== "all" || evalStatus !== "all") && (
              <button
                onClick={() => {
                  setSearch("");
                  setFilterProgram("all");
                  setFilterGrade("all");
                  setFilterRoom("all");
                  setFilterSchool("all");
                  setEvalStatus("all");
                }}
                className="text-xs font-medium text-blue-700 hover:underline"
              >
                ล้างตัวกรองทั้งหมด
              </button>
            )}
          </div>
        </div>

        {/* Student Evaluation Tracking Table */}
        <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-x-auto">
        <div className="border-b border-slate-100 px-5 py-3.5 flex items-center justify-between">
          <h2 className="text-sm font-bold text-blue-950">
            รายชื่อตรวจสอบการประเมินโครงการของนักเรียน ({rows.length} คน)
          </h2>
          <span className="text-xs text-slate-500">ประเมินแล้ว {counts.evaluated} · ยังไม่ประเมิน {counts.pending}</span>
        </div>
        <table className="w-full min-w-[860px] text-sm border-collapse">
          <thead>
            <tr className="bg-slate-100 text-xs text-slate-600 border-b border-slate-200">
              <th className="px-4 py-3 text-left font-semibold">รหัส</th>
              <th className="px-4 py-3 text-left font-semibold">ชื่อ–สกุล</th>
              <th className="px-3 py-3 font-semibold">ชั้น/แผนฯ</th>
              <th className="px-3 py-3 text-left font-semibold">โรงเรียนเครือข่าย</th>
              <th className="px-3 py-3 font-semibold">สถานะประเมิน</th>
              <th className="px-3 py-3 font-semibold">คะแนนเฉลี่ย</th>
              <th className="px-3 py-3 text-left font-semibold">ข้อคิดเห็น/ข้อเสนอแนะ</th>
              <th className="px-4 py-3 text-right font-semibold">รายละเอียด</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr>
                <td colSpan={8} className="px-4 py-10 text-center text-slate-500">
                  กำลังโหลดข้อมูลการประเมิน...
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-4 py-10 text-center text-slate-500">
                  ไม่พบรายชื่อนักเรียนตามตัวกรองที่เลือก
                </td>
              </tr>
            ) : (
              rows.map((r) => {
                const prog = PROGRAM_MAP[r.program];
                return (
                  <tr key={r.student_id} className="hover:bg-slate-50/80">
                    <td className="px-4 py-2.5 font-mono text-xs text-slate-700">{r.student_id}</td>
                    <td className="px-4 py-2.5 font-medium text-slate-900">
                      {r.prefix}{r.first_name} {r.last_name}
                    </td>
                    <td className="px-3 py-2.5 text-center">
                      <span className="text-xs font-medium text-slate-700 block">{r.grade}/{r.room}</span>
                      <span className={`inline-block rounded px-1.5 py-0.5 text-[10px] font-bold border ${prog.badgeClass}`}>
                        {prog.name}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-xs text-slate-700">{r.target_school.replace("โรงเรียน", "รร.")}</td>
                    <td className="px-3 py-2.5 text-center">
                      {r.has_evaluated === 1 ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                          <CheckCircle2 className="h-3 w-3" /> ประเมินแล้ว
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
                          <Clock className="h-3 w-3" /> ยังไม่ประเมิน
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-center font-bold text-blue-900">
                      {r.avg_score != null ? Number(r.avg_score).toFixed(2) : "—"}
                    </td>
                    <td className="px-3 py-2.5 text-xs text-slate-600 max-w-xs truncate">
                      {r.top_learning?.trim() || r.improvement_suggestion?.trim() || "—"}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      {r.has_evaluated === 1 ? (
                        <button
                          onClick={() => setDetailRow(r)}
                          className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-xs font-semibold text-blue-900 hover:bg-blue-100"
                        >
                          <Eye className="h-3.5 w-3.5" /> ดูคำตอบ
                        </button>
                      ) : (
                        <span className="text-xs text-slate-300">—</span>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
        </div>
      </div>

      {/* Individual Student Evaluation Detail Modal */}
      {detailRow && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 p-4 backdrop-blur-sm">
          <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 bg-sky-900 px-6 py-4 text-white">
              <div>
                <h3 className="text-lg font-bold">
                  ผลประเมินของ {detailRow.prefix}{detailRow.first_name} {detailRow.last_name} ({detailRow.student_id})
                </h3>
                <p className="text-xs text-sky-200">
                  {detailRow.grade}/{detailRow.room} ({detailRow.program}) · คะแนนเฉลี่ย{" "}
                  <strong>{detailRow.avg_score != null ? Number(detailRow.avg_score).toFixed(2) : "-"}/5.00</strong> · ส่งเมื่อ{" "}
                  {formatThaiDateTime(detailRow.eval_submitted_at)}
                </p>
              </div>
              <button onClick={() => setDetailRow(null)} className="rounded-lg p-1 hover:bg-white/20">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-4">
              {EVALUATION_DIMENSIONS.map((dim) => {
                const qs = EVALUATION_QUESTIONS.filter((q) => q.dimensionId === dim.id);
                return (
                  <div key={dim.id} className="rounded-xl border border-slate-200 overflow-hidden">
                    <div className="bg-slate-50 border-b border-slate-200 px-4 py-2 text-xs font-bold text-blue-950">
                      {dim.title}
                    </div>
                    <div className="divide-y divide-slate-100">
                      {qs.map((q) => {
                        const val = detailRow[q.key] ?? 0;
                        return (
                          <div key={q.key} className="flex items-center justify-between gap-3 px-4 py-2 text-xs">
                            <span className="text-slate-700">
                              <strong>{q.number}.</strong> {q.text}
                            </span>
                            <span className="shrink-0 rounded-lg bg-blue-50 border border-blue-200 px-2.5 py-1 font-bold text-blue-900">
                              {val} ({RATING_LABELS[val] || "-"})
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5">
                  <p className="text-xs font-bold text-emerald-900 mb-1">สิ่งที่ได้รับ / ความประทับใจมากที่สุด</p>
                  <p className="text-sm text-slate-800 whitespace-pre-wrap">{detailRow.top_learning?.trim() || "—"}</p>
                </div>
                <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3.5">
                  <p className="text-xs font-bold text-amber-900 mb-1">ข้อเสนอแนะเพื่อพัฒนาครั้งต่อไป</p>
                  <p className="text-sm text-slate-800 whitespace-pre-wrap">
                    {detailRow.improvement_suggestion?.trim() || "—"}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
