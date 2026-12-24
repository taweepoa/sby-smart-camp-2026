import { useEffect, useRef, useState } from "react";
import * as XLSX from "xlsx";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import {
  BookOpenCheck,
  Search,
  Eye,
  FileDown,
  Download,
  Award,
  Star,
  CheckCircle2,
  AlertCircle,
  Loader2,
  X,
  RefreshCw,
  Clock,
  Users,
  FileCheck2,
} from "lucide-react";
import {
  GRADES,
  PROGRAM_MAP,
  PROGRAMS,
  SUBMISSION_STATUS_META,
  TARGET_SCHOOL_NAMES,
} from "../../shared/projectData";
import {
  buildVerifyUrl,
  getStarLevelMeta,
  isCertificateEligible,
  STAR_LEVELS,
} from "../../shared/certificate";
import { apiFetch } from "../../lib/api";
import {
  exportA4PagesToPdf,
  exportCertificateToPdf,
  generateQrDataUrl,
} from "../../utils/pdfGenerator";
import { BookletPdfView } from "../pdf/PdfTemplates";
import { CertificateTemplate } from "../pdf/CertificateTemplate";
import type {
  ActivityRecord,
  BookletPayload,
  DashboardSummary,
  MediaFile,
  StudentCertificatePayload,
  StudentInfo,
} from "../../types/app";

export function AdminActivityMonitor() {
  const [students, setStudents] = useState<StudentInfo[]>([]);
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [availableRooms, setAvailableRooms] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Filters
  const [search, setSearch] = useState("");
  const [filterProgram, setFilterProgram] = useState("all");
  const [filterGrade, setFilterGrade] = useState("all");
  const [filterRoom, setFilterRoom] = useState("all");
  const [filterSchool, setFilterSchool] = useState("all");
  const [filterStatus, setFilterStatus] = useState("all");

  // Inspect & Review Modal
  const [inspectData, setInspectData] = useState<{
    student: StudentInfo;
    record: ActivityRecord | null;
    media: MediaFile[];
  } | null>(null);
  const [reviewComment, setReviewComment] = useState("");
  const [reviewStars, setReviewStars] = useState<number>(5);
  const [reviewSaving, setReviewSaving] = useState(false);

  // PDF & Certificate export
  const [pdfBooklet, setPdfBooklet] = useState<BookletPayload | null>(null);
  const [qrMap, setQrMap] = useState<Record<string, string>>({});
  const [pdfProgress, setPdfProgress] = useState<string | null>(null);
  const pdfRef = useRef<HTMLDivElement | null>(null);
  const [certPayload, setCertPayload] = useState<StudentCertificatePayload | null>(null);
  const [certQrUrl, setCertQrUrl] = useState("");
  const certRef = useRef<HTMLDivElement | null>(null);

  const loadAll = async () => {
    setLoading(true);
    try {
      const stuParams = new URLSearchParams();
      if (search.trim()) stuParams.set("search", search.trim());
      if (filterProgram !== "all") stuParams.set("program", filterProgram);
      if (filterGrade !== "all") stuParams.set("grade", filterGrade);
      if (filterRoom !== "all") stuParams.set("room", filterRoom);
      if (filterSchool !== "all") stuParams.set("targetSchool", filterSchool);
      if (filterStatus !== "all") stuParams.set("status", filterStatus);

      const dashParams = new URLSearchParams();
      if (filterProgram !== "all") dashParams.set("program", filterProgram);
      if (filterGrade !== "all") dashParams.set("grade", filterGrade);
      if (filterRoom !== "all") dashParams.set("room", filterRoom);
      if (filterSchool !== "all") dashParams.set("targetSchool", filterSchool);

      const [stuRes, dashRes] = await Promise.all([
        apiFetch<{ students: StudentInfo[] }>(`/api/admin/students?${stuParams.toString()}`),
        apiFetch<DashboardSummary>(`/api/dashboard/summary?${dashParams.toString()}`),
      ]);
      setStudents(stuRes.students);
      setSummary(dashRes);
      if (dashRes.filters.availableRooms.length > 0) {
        setAvailableRooms(dashRes.filters.availableRooms);
      }
    } catch (err) {
      setFeedback({ type: "error", text: err instanceof Error ? err.message : "โหลดข้อมูลบันทึกกิจกรรมไม่สำเร็จ" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const t = setTimeout(() => {
      void loadAll();
    }, 150);
    return () => clearTimeout(t);
  }, [search, filterProgram, filterGrade, filterRoom, filterSchool, filterStatus]);

  const openInspect = async (studentId: string) => {
    try {
      const res = await apiFetch<{ student: StudentInfo; record: ActivityRecord | null; media: MediaFile[] }>(
        `/api/admin/records/${encodeURIComponent(studentId)}`
      );
      setInspectData(res);
      setReviewComment(res.record?.teacher_comment || "");
      setReviewStars(res.record?.star_rating && res.record.star_rating >= 1 ? res.record.star_rating : 5);
    } catch (err) {
      setFeedback({ type: "error", text: err instanceof Error ? err.message : "โหลดข้อมูลรายบุคคลไม่สำเร็จ" });
    }
  };

  const handleSaveReview = async (status: "reviewed" | "draft") => {
    if (!inspectData) return;
    if (status === "draft" && !reviewComment.trim()) {
      setFeedback({
        type: "error",
        text: "กรุณาระบุข้อเสนอแนะหรือจุดที่ต้องปรับปรุงในช่องความเห็นครู ก่อนกดส่งกลับแก้ไข",
      });
      return;
    }
    setReviewSaving(true);
    setFeedback(null);
    try {
      const res = await apiFetch<{
        ok: boolean;
        status: string;
        starRating: number;
        certificate?: { cert_number: string } | null;
      }>(`/api/admin/records/${encodeURIComponent(inspectData.student.student_id)}/review`, {
        method: "POST",
        body: JSON.stringify({
          status,
          teacherComment: reviewComment,
          starRating: status === "reviewed" ? reviewStars : undefined,
        }),
      });
      const starInfo = getStarLevelMeta(res.starRating);
      if (status === "reviewed") {
        setFeedback({
          type: "success",
          text: res.certificate
            ? `อนุมัติผ่าน (${res.starRating} ดาว · ${starInfo?.label || ""}) และออกเกียรติบัตรเลขที่ ${res.certificate.cert_number} เรียบร้อยแล้ว`
            : `อนุมัติผ่าน (${res.starRating} ดาว · ${starInfo?.label || ""}) เรียบร้อยแล้ว — ระบบจะออกเลขเกียรติบัตรทันทีเมื่อนักเรียนประเมินโครงการครบ`,
        });
      } else {
        setFeedback({ type: "success", text: "ส่งกลับให้นักเรียนปรับปรุงแก้ไขพร้อมคอมเมนต์เรียบร้อยแล้ว" });
      }
      setInspectData(null);
      await loadAll();
    } catch (err) {
      setFeedback({ type: "error", text: err instanceof Error ? err.message : "บันทึกผลการตรวจไม่สำเร็จ" });
    } finally {
      setReviewSaving(false);
    }
  };

  const exportBooklet = async (booklet: BookletPayload, filename: string) => {
    if (!booklet.entries.length) {
      setFeedback({ type: "error", text: "ไม่พบข้อมูลสำหรับออกเอกสาร PDF" });
      return;
    }
    setPdfProgress("กำลังเตรียมเอกสารและสร้าง QR Code...");
    try {
      const qrs: Record<string, string> = {};
      for (const entry of booklet.entries) {
        for (const vl of entry.record?.video_links || []) {
          qrs[`link:${vl.url}`] = await generateQrDataUrl(vl.url);
        }
        for (const vf of entry.media.filter((m) => m.media_type === "video")) {
          qrs[`file:${vf.id}`] = await generateQrDataUrl(`${window.location.origin}${vf.url}`);
        }
      }
      setQrMap(qrs);
      setPdfBooklet(booklet);
      await new Promise((r) => setTimeout(r, 250));
      if (!pdfRef.current) throw new Error("ไม่พบพื้นที่สร้าง PDF");
      await exportA4PagesToPdf(pdfRef.current, filename, (cur, total) => {
        setPdfProgress(`กำลังสร้างไฟล์ PDF หน้า ${cur} จาก ${total}...`);
      });
    } catch (err) {
      setFeedback({ type: "error", text: err instanceof Error ? err.message : "สร้าง PDF ไม่สำเร็จ" });
    } finally {
      setPdfProgress(null);
    }
  };

  const handleExportIndividualPdf = async (studentId: string) => {
    try {
      const res = await apiFetch<{ student: StudentInfo; record: ActivityRecord | null; media: MediaFile[] }>(
        `/api/admin/records/${encodeURIComponent(studentId)}`
      );
      await exportBooklet(
        {
          title: `รายงานผลการเข้าร่วมกิจกรรม — ${res.student.prefix}${res.student.first_name} ${res.student.last_name}`,
          subtitle: `${res.student.grade}/${res.student.room} (${res.student.program})`,
          entries: [res],
        },
        `SBY_SmartCamp_${studentId}_รายบุคคล.pdf`
      );
    } catch (err) {
      setFeedback({ type: "error", text: err instanceof Error ? err.message : "ดึงข้อมูลรายบุคคลไม่สำเร็จ" });
    }
  };

  const handleExportFilteredBooklet = async () => {
    try {
      const params = new URLSearchParams();
      if (filterProgram !== "all") params.set("program", filterProgram);
      if (filterGrade !== "all") params.set("grade", filterGrade);
      if (filterRoom !== "all") params.set("room", filterRoom);
      if (filterSchool !== "all") params.set("targetSchool", filterSchool);
      if (filterStatus !== "all") params.set("status", filterStatus);
      const booklet = await apiFetch<BookletPayload>(`/api/admin/booklet?${params.toString()}`);
      await exportBooklet(booklet, "SBY_SmartCamp_2026_รวมเล่มบันทึกกิจกรรม.pdf");
    } catch (err) {
      setFeedback({ type: "error", text: err instanceof Error ? err.message : "ดึงข้อมูลรวมเล่มไม่สำเร็จ" });
    }
  };

  const handleExportStudentCertificate = async (studentId: string) => {
    setPdfProgress("กำลังสร้างเกียรติบัตร PDF...");
    try {
      const res = await apiFetch<StudentCertificatePayload>(
        `/api/admin/students/${encodeURIComponent(studentId)}/certificate`
      );
      if (!res.student || !res.certificate) throw new Error("ไม่สามารถสร้างข้อมูลเกียรติบัตรได้");
      const qr = await generateQrDataUrl(buildVerifyUrl(window.location.origin, res.certificate.verify_code));
      setCertQrUrl(qr);
      setCertPayload(res);
      await new Promise((r) => setTimeout(r, 260));
      if (!certRef.current) throw new Error("ไม่พบพื้นที่สร้างเกียรติบัตร");
      await exportCertificateToPdf(certRef.current, `เกียรติบัตร_SBY_Smart_Camp_2026_${studentId}.pdf`);
      await loadAll();
    } catch (err) {
      setFeedback({ type: "error", text: err instanceof Error ? err.message : "ออกเกียรติบัตรไม่สำเร็จ" });
    } finally {
      setPdfProgress(null);
    }
  };

  const handleExportExcel = () => {
    const rows = students.map((s) => ({
      รหัสนักเรียน: s.student_id,
      คำนำหน้า: s.prefix,
      ชื่อ: s.first_name,
      นามสกุล: s.last_name,
      ระดับชั้น: s.grade,
      ห้อง: s.room,
      แผนการเรียน: s.program,
      โรงเรียนเครือข่าย: s.target_school,
      สถานะบันทึก: SUBMISSION_STATUS_META[s.submission_status].label,
      จำนวนรูปภาพ: s.photo_count ?? 0,
      จำนวนวิดีโอ: (s.video_link_count ?? 0) + (s.video_file_count ?? 0),
      ประเมินโครงการแล้ว: s.has_evaluated === 1 ? "ประเมินแล้ว" : "ยังไม่ประเมิน",
      ดาวกำลังใจ: s.star_rating ? `${s.star_rating} ดาว (${getStarLevelMeta(s.star_rating)?.label || ""})` : "-",
      เลขที่เกียรติบัตร: s.cert_number || "-",
      ความเห็นครู: s.teacher_comment || "",
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "ActivityRecords");
    XLSX.writeFile(wb, "ติดตามการบันทึกกิจกรรม_SBY_SmartCamp_2026.xlsx");
  };

  const overall = summary?.submissions.overall;
  const chartData = (summary?.submissions.byClassroom || []).map((c) => ({
    name: c.label,
    ตรวจแล้ว: c.reviewed,
    รอตรวจ: c.submitted,
    ฉบับร่าง: c.draft,
    ยังไม่เริ่ม: c.notStarted,
  }));

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      {/* Header Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-blue-950 via-indigo-900 to-sky-800 p-6 text-white shadow-sm no-print">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-0.5 text-[11px] font-semibold text-amber-200">
              มุมมองครูผู้ดูแลระบบ (Admin)
            </span>
            <h1 className="text-2xl font-bold mt-1.5 flex items-center gap-2">
              <BookOpenCheck className="h-6 w-6 text-amber-300" />
              ข้อมูลและแดชบอร์ดสรุปการบันทึกกิจกรรมนักเรียน
            </h1>
            <p className="text-sm text-sky-100 mt-1">
              ติดตามความคืบหน้าการส่งงาน กรองตามห้องเรียน/แผนการเรียน ตรวจอนุมัติให้ดาว 1–5 ดาว และดาวน์โหลด PDF รวมเล่มได้ทันที
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => void handleExportFilteredBooklet()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-4 py-2 text-xs font-bold text-blue-950 hover:bg-amber-300 transition"
            >
              <FileDown className="h-4 w-4" /> PDF รวมเล่ม (ตามตัวกรอง)
            </button>
            <button
              onClick={handleExportExcel}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 border border-white/25 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/25 transition"
            >
              <Download className="h-4 w-4" /> Excel ({students.length})
            </button>
            <button
              onClick={() => void loadAll()}
              className="inline-flex items-center gap-1 rounded-xl border border-white/25 px-3 py-2 text-xs text-sky-100 hover:bg-white/15 transition"
              title="รีเฟรชข้อมูล"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            </button>
          </div>
        </div>
      </div>

      {feedback && (
        <div
          className={`flex items-center gap-2.5 rounded-xl border px-4 py-3 text-sm no-print ${
            feedback.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-rose-200 bg-rose-50 text-rose-800"
          }`}
        >
          {feedback.type === "success" ? <CheckCircle2 className="h-5 w-5 shrink-0" /> : <AlertCircle className="h-5 w-5 shrink-0" />}
          <span>{feedback.text}</span>
        </div>
      )}

      {pdfProgress && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm no-print">
          <div className="rounded-2xl bg-white p-6 shadow-2xl flex items-center gap-3 text-sm font-semibold text-blue-950">
            <Loader2 className="h-5 w-5 animate-spin text-blue-700" />
            <span>{pdfProgress}</span>
          </div>
        </div>
      )}

      {/* Submission Summary Dashboard KPI Cards */}
      {overall && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 no-print">
          <button
            onClick={() => setFilterStatus("all")}
            className="text-left rounded-2xl border border-slate-200 bg-white p-5 shadow-sm hover:border-blue-300 transition"
          >
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-slate-500">นักเรียนตามตัวกรอง</p>
              <Users className="h-5 w-5 text-blue-700" />
            </div>
            <p className="text-3xl font-bold text-blue-950 mt-2">{overall.total}</p>
            <p className="text-xs text-slate-500 mt-1">
              ส่งงานแล้วรวม <strong className="text-blue-800">{overall.completed} คน ({overall.completionPercent}%)</strong>
            </p>
          </button>

          <button
            onClick={() => setFilterStatus("submitted")}
            className={`text-left rounded-2xl border p-5 shadow-sm transition ${
              filterStatus === "submitted"
                ? "border-sky-500 bg-sky-50 ring-2 ring-sky-200"
                : "border-sky-200 bg-white hover:border-sky-400"
            }`}
          >
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-sky-700">ส่งแล้ว — รอครูตรวจอนุมัติ</p>
              <Clock className="h-5 w-5 text-sky-600" />
            </div>
            <p className="text-3xl font-bold text-sky-900 mt-2">{overall.submitted}</p>
            <p className="text-xs text-sky-700 mt-1">คลิกเพื่อกรองรายการที่รอตรวจ</p>
          </button>

          <button
            onClick={() => setFilterStatus("reviewed")}
            className={`text-left rounded-2xl border p-5 shadow-sm transition ${
              filterStatus === "reviewed"
                ? "border-emerald-500 bg-emerald-50 ring-2 ring-emerald-200"
                : "border-emerald-200 bg-white hover:border-emerald-400"
            }`}
          >
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-emerald-700">ตรวจอนุมัติผ่านแล้ว</p>
              <FileCheck2 className="h-5 w-5 text-emerald-600" />
            </div>
            <p className="text-3xl font-bold text-emerald-900 mt-2">{overall.reviewed}</p>
            <p className="text-xs text-emerald-700 mt-1">
              คิดเป็น {overall.total ? Math.round((overall.reviewed / overall.total) * 100) : 0}% ของกลุ่มที่เลือก
            </p>
          </button>

          <button
            onClick={() => setFilterStatus("not_started")}
            className={`text-left rounded-2xl border p-5 shadow-sm transition ${
              filterStatus === "not_started"
                ? "border-amber-500 bg-amber-50 ring-2 ring-amber-200"
                : "border-amber-200 bg-white hover:border-amber-400"
            }`}
          >
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-amber-800">ยังไม่ส่ง / ฉบับร่าง</p>
              <AlertCircle className="h-5 w-5 text-amber-600" />
            </div>
            <p className="text-3xl font-bold text-amber-900 mt-2">{overall.notStarted + overall.draft}</p>
            <p className="text-xs text-amber-700 mt-1">
              ยังไม่เริ่ม {overall.notStarted} · ฉบับร่าง {overall.draft}
            </p>
          </button>
        </div>
      )}

      {/* Submission Progress Chart by Classroom */}
      {chartData.length > 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm no-print">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <h2 className="text-sm font-bold text-blue-950">กราฟสรุปสถานะการบันทึกกิจกรรมแยกตามห้องเรียน</h2>
            <span className="text-xs text-slate-500">แสดงข้อมูลตามตัวกรองปัจจุบัน</span>
          </div>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 6, right: 12, left: -12, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: "12px" }} />
                <Bar dataKey="ตรวจแล้ว" stackId="a" fill="#059669" radius={[0, 0, 0, 0]} />
                <Bar dataKey="รอตรวจ" stackId="a" fill="#0284c7" />
                <Bar dataKey="ฉบับร่าง" stackId="a" fill="#f59e0b" />
                <Bar dataKey="ยังไม่เริ่ม" stackId="a" fill="#cbd5e1" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      <div className="space-y-3 no-print">
        {/* Filter Bar */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-6">
            <div className="relative lg:col-span-2">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="ค้นหารหัสนักเรียน ชื่อ–สกุล หรืออีเมล..."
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
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="all">ทุกสถานะการส่ง</option>
              <option value="submitted">ส่งแล้ว (รอครูตรวจ)</option>
              <option value="reviewed">ตรวจอนุมัติแล้ว</option>
              <option value="draft">ฉบับร่าง / ส่งกลับแก้ไข</option>
              <option value="not_started">ยังไม่บันทึก</option>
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
            {(search || filterProgram !== "all" || filterGrade !== "all" || filterRoom !== "all" || filterSchool !== "all" || filterStatus !== "all") && (
              <button
                onClick={() => {
                  setSearch("");
                  setFilterProgram("all");
                  setFilterGrade("all");
                  setFilterRoom("all");
                  setFilterSchool("all");
                  setFilterStatus("all");
                }}
                className="text-xs font-medium text-blue-700 hover:underline"
              >
                ล้างตัวกรองทั้งหมด
              </button>
            )}
          </div>
        </div>

        {/* Student Activity Records Table */}
        <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-x-auto">
        <div className="border-b border-slate-100 px-5 py-3.5 flex items-center justify-between">
          <h2 className="text-sm font-bold text-blue-950">
            รายชื่อและข้อมูลการบันทึกกิจกรรมนักเรียน ({students.length} คน)
          </h2>
          <span className="text-xs text-slate-500">กดปุ่ม “ตรวจงาน” เพื่ออ่านบันทึก ให้ดาว 1–5 ดาว และอนุมัติเกียรติบัตร</span>
        </div>
        <table className="w-full min-w-[920px] text-sm border-collapse">
          <thead>
            <tr className="bg-slate-100 text-xs text-slate-600 border-b border-slate-200">
              <th className="px-4 py-3 text-left font-semibold">รหัส</th>
              <th className="px-4 py-3 text-left font-semibold">ชื่อ–สกุล</th>
              <th className="px-3 py-3 font-semibold">ชั้น/แผนฯ</th>
              <th className="px-3 py-3 text-left font-semibold">โรงเรียนเครือข่าย</th>
              <th className="px-3 py-3 font-semibold">สื่อ (รูป/คลิป)</th>
              <th className="px-3 py-3 font-semibold">สถานะ & ดาว</th>
              <th className="px-3 py-3 font-semibold">ประเมิน</th>
              <th className="px-4 py-3 text-right font-semibold">จัดการ</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr>
                <td colSpan={8} className="px-4 py-10 text-center text-slate-500">
                  กำลังโหลดข้อมูลการบันทึกกิจกรรม...
                </td>
              </tr>
            ) : students.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-4 py-10 text-center text-slate-500">
                  ไม่พบข้อมูลนักเรียนตามเงื่อนไขที่เลือก
                </td>
              </tr>
            ) : (
              students.map((s) => {
                const prog = PROGRAM_MAP[s.program];
                const sm = SUBMISSION_STATUS_META[s.submission_status];
                return (
                  <tr key={s.student_id} className="hover:bg-slate-50/80">
                    <td className="px-4 py-2.5 font-mono text-xs text-slate-700">{s.student_id}</td>
                    <td className="px-4 py-2.5">
                      <p className="font-medium text-slate-900">{s.prefix}{s.first_name} {s.last_name}</p>
                      <p className="text-[11px] text-slate-400">{s.bound_email || s.email || "ยังไม่ผูกอีเมล"}</p>
                    </td>
                    <td className="px-3 py-2.5 text-center">
                      <span className="text-xs font-medium text-slate-700 block">{s.grade}/{s.room}</span>
                      <span className={`inline-block rounded px-1.5 py-0.5 text-[10px] font-bold border ${prog.badgeClass}`}>
                        {prog.name}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-xs text-slate-700">{s.target_school.replace("โรงเรียน", "รร.")}</td>
                    <td className="px-3 py-2.5 text-center text-xs text-slate-600">
                      {s.photo_count ?? 0} รูป · {(s.video_link_count ?? 0) + (s.video_file_count ?? 0)} วิดีโอ
                    </td>
                    <td className="px-3 py-2.5 text-center">
                      <span className={`inline-block rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${sm.badgeClass}`}>
                        {sm.label}
                      </span>
                      {s.submission_status === "reviewed" && (s.star_rating ?? 0) > 0 && (
                        <div className="mt-1 flex items-center justify-center gap-0.5" title={getStarLevelMeta(s.star_rating)?.label || ""}>
                          {[1, 2, 3, 4, 5].map((n) => (
                            <Star
                              key={n}
                              className={`h-3 w-3 ${
                                n <= (s.star_rating ?? 0) ? "fill-amber-400 text-amber-500" : "text-slate-200"
                              }`}
                            />
                          ))}
                        </div>
                      )}
                      {s.cert_number && <p className="mt-0.5 text-[10px] font-mono text-amber-800">{s.cert_number}</p>}
                    </td>
                    <td className="px-3 py-2.5 text-center text-xs">
                      {s.has_evaluated === 1 ? (
                        <span className="text-emerald-700 font-bold">✓</span>
                      ) : (
                        <span className="text-slate-300">—</span>
                      )}
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => void openInspect(s.student_id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-xs font-semibold text-blue-900 hover:bg-blue-100"
                          title="ตรวจบันทึกและอนุมัติ"
                        >
                          <Eye className="h-3.5 w-3.5" /> ตรวจงาน
                        </button>
                        <button
                          onClick={() => void handleExportIndividualPdf(s.student_id)}
                          className="rounded-lg border border-slate-200 bg-white p-1.5 text-emerald-700 hover:bg-emerald-50"
                          title="ดาวน์โหลด PDF รายบุคคล"
                        >
                          <FileDown className="h-4 w-4" />
                        </button>
                        {isCertificateEligible(s.submission_status, s.has_evaluated) && (
                          <button
                            onClick={() => void handleExportStudentCertificate(s.student_id)}
                            className="rounded-lg border border-amber-200 bg-amber-50 p-1.5 text-amber-700 hover:bg-amber-100"
                            title={s.cert_number ? `ดาวน์โหลดเกียรติบัตร (${s.cert_number})` : "ดาวน์โหลดเกียรติบัตร PDF"}
                          >
                            <Award className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
        </div>
      </div>

      {/* Individual Inspection & 1-5 Star Review Modal */}
      {inspectData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 p-4 backdrop-blur-sm no-print">
          <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 bg-blue-950 px-6 py-4 text-white">
              <div>
                <h3 className="text-lg font-bold">
                  {inspectData.student.prefix}{inspectData.student.first_name} {inspectData.student.last_name} ({inspectData.student.student_id})
                </h3>
                <p className="text-xs text-sky-200">
                  {inspectData.student.grade}/{inspectData.student.room} ({inspectData.student.program}) · {inspectData.record?.target_school || inspectData.student.target_school}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => void handleExportIndividualPdf(inspectData.student.student_id)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-bold text-blue-950 hover:bg-amber-300"
                >
                  <FileDown className="h-4 w-4" /> PDF รายบุคคล
                </button>
                <button onClick={() => setInspectData(null)} className="rounded-lg p-1 hover:bg-white/20">
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-4">
              {!inspectData.record ? (
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-8 text-center text-sm text-slate-500">
                  นักเรียนคนนี้ยังไม่ได้เริ่มบันทึกข้อมูลกิจกรรม
                </div>
              ) : (
                <>
                  {[
                    { title: "1. การวางแผนกิจกรรม", text: inspectData.record.planning_text },
                    { title: "2. การจัดเตรียมอุปกรณ์และซักซ้อม", text: inspectData.record.preparation_text },
                    { title: "3. การเข้าร่วมและดำเนินกิจกรรม", text: inspectData.record.execution_text },
                    { title: "สิ่งที่ได้เรียนรู้จากการสื่อสารกับน้อง", text: inspectData.record.learning_reflection },
                    { title: "อุปสรรคที่พบและวิธีแก้ไข", text: inspectData.record.obstacles_solutions },
                    { title: "4. ความประทับใจ", text: inspectData.record.impression_text },
                  ].map((b) => (
                    <div key={b.title} className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                      <p className="text-xs font-bold text-blue-900 mb-1">{b.title}</p>
                      <p className="text-sm text-slate-800 whitespace-pre-wrap">{b.text || "—"}</p>
                    </div>
                  ))}

                  {inspectData.media.length > 0 && (
                    <div className="grid gap-3 sm:grid-cols-3">
                      {inspectData.media.map((m) =>
                        m.media_type === "photo" ? (
                          <div key={m.id} className="rounded-xl border border-slate-200 overflow-hidden bg-slate-50">
                            <img src={m.url} alt={m.caption || "ภาพถ่ายกิจกรรม"} className="h-36 w-full object-contain bg-slate-100" />
                            <p className="p-2 text-[11px] text-slate-700">
                              {m.caption?.trim() || "— ยังไม่ได้ระบุคำบรรยายภาพ —"}
                            </p>
                          </div>
                        ) : (
                          <div key={m.id} className="rounded-xl border border-violet-200 bg-violet-50 p-2 sm:col-span-2">
                            <p className="text-xs font-semibold text-violet-900 mb-1">{m.caption || m.original_name}</p>
                            <video controls src={m.url} className="w-full max-h-48 rounded-lg bg-black" />
                          </div>
                        )
                      )}
                    </div>
                  )}

                  <div className="border-t border-slate-200 pt-4 space-y-4">
                    <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs font-bold text-amber-950 flex items-center gap-1.5">
                          <Star className="h-4 w-4 fill-amber-400 text-amber-500" />
                          ให้ดาวกำลังใจและระดับผลการประเมินบนเกียรติบัตร (1–5 ดาว)
                        </p>
                        <span className="rounded-full bg-white border border-amber-300 px-2.5 py-0.5 text-xs font-bold text-amber-900">
                          {reviewStars} ดาว · {STAR_LEVELS[reviewStars]?.label}
                        </span>
                      </div>
                      <div className="grid grid-cols-5 gap-2">
                        {[1, 2, 3, 4, 5].map((n) => {
                          const active = reviewStars === n;
                          return (
                            <button
                              key={n}
                              type="button"
                              onClick={() => setReviewStars(n)}
                              className={`flex flex-col items-center justify-center rounded-xl border px-2 py-2.5 transition ${
                                active
                                  ? "border-amber-500 bg-amber-100 shadow-sm ring-2 ring-amber-300/60"
                                  : "border-slate-200 bg-white hover:border-amber-300 hover:bg-amber-50/50"
                              }`}
                            >
                              <div className="flex items-center gap-0.5">
                                {[1, 2, 3, 4, 5].map((k) => (
                                  <Star
                                    key={k}
                                    className={`h-3 w-3 sm:h-3.5 sm:w-3.5 ${
                                      k <= n ? "fill-amber-400 text-amber-500" : "text-slate-200"
                                    }`}
                                  />
                                ))}
                              </div>
                              <span className="mt-1 text-[11px] font-bold text-slate-800">{n} ดาว</span>
                              <span className="text-[10px] text-slate-500 text-center leading-tight">
                                {STAR_LEVELS[n].label}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                      <p className="text-xs text-amber-900">
                        เกณฑ์ระดับที่เลือก: <strong>{STAR_LEVELS[reviewStars]?.label}</strong> — {STAR_LEVELS[reviewStars]?.description}
                      </p>
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-xs font-bold text-slate-700">
                        ความเห็น / คำชื่นชม / จุดที่ต้องปรับปรุง (จำเป็นเมื่อส่งกลับแก้ไข)
                      </label>
                      <textarea
                        rows={3}
                        value={reviewComment}
                        onChange={(e) => setReviewComment(e.target.value)}
                        placeholder="เขียนคำชื่นชมกำลังใจให้แก่นักเรียน หรือระบุจุดที่ต้องการให้นักเรียนปรับปรุงเพิ่มเติม..."
                        className="w-full rounded-xl border border-slate-300 p-3 text-sm"
                      />
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1">
                      <span className="text-xs text-slate-500">
                        สถานะแบบประเมินโครงการ:{" "}
                        {inspectData.student.has_evaluated === 1 ? (
                          <strong className="text-emerald-700">ทำแบบประเมินแล้ว ✓</strong>
                        ) : (
                          <strong className="text-amber-700">ยังไม่ทำแบบประเมิน</strong>
                        )}
                      </span>
                      <div className="flex justify-end gap-2">
                        <button
                          disabled={reviewSaving}
                          onClick={() => void handleSaveReview("draft")}
                          className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-100 disabled:opacity-50"
                        >
                          ส่งกลับให้นักเรียนแก้ไข
                        </button>
                        <button
                          disabled={reviewSaving}
                          onClick={() => void handleSaveReview("reviewed")}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-5 py-2 text-xs font-bold text-white hover:bg-emerald-800 disabled:opacity-50"
                        >
                          <Award className="h-4 w-4" />
                          อนุมัติผ่าน & ให้เกียรติบัตร ({reviewStars} ดาว)
                        </button>
                      </div>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Off-screen PDF & Certificate Renderers */}
      {pdfBooklet && (
        <div
          ref={pdfRef}
          className="print-only-container"
          style={{ position: "fixed", left: "-10000px", top: 0, width: "794px", zIndex: -1 }}
        >
          <BookletPdfView booklet={pdfBooklet} qrMap={qrMap} includeCover={pdfBooklet.entries.length > 1} />
        </div>
      )}

      {certPayload?.student && certPayload?.certificate && (
        <div
          ref={certRef}
          className="print-only-container"
          style={{ position: "fixed", left: "-10000px", top: 0, width: "1123px", zIndex: -1 }}
        >
          <CertificateTemplate
            student={certPayload.student}
            certificate={certPayload.certificate}
            starRating={certPayload.starRating}
            settings={certPayload.settings}
            qrDataUrl={certQrUrl}
          />
        </div>
      )}
    </div>
  );
}
