import { useEffect, useRef, useState } from "react";
import * as XLSX from "xlsx";
import {
  Users,
  ClipboardList,
  HardDrive,
  Settings,
  Plus,
  Upload,
  Download,
  Search,
  Eye,
  FileDown,
  Trash2,
  Edit3,
  Unlink,
  CheckCircle2,
  AlertCircle,
  Loader2,
  X,
  Shield,
  FileText,
  Printer,
  LogIn,
  Award,
  Star,
} from "lucide-react";
import {
  ACTIVITY_ROLES,
  GRADES,
  PROGRAM_MAP,
  PROGRAMS,
  R2_FREE_TIER_LIMIT_BYTES,
  SUBMISSION_STATUS_META,
  TARGET_SCHOOL_NAMES,
  type ProgramCode,
} from "../shared/projectData";
import {
  buildVerifyUrl,
  DEFAULT_CERT_SETTINGS,
  formatCertificateNumber,
  getStarLevelMeta,
  isCertificateEligible,
  normalizeStartNumber,
  STAR_LEVELS,
} from "../shared/certificate";
import { parseRosterRows, type RosterParseResult } from "../shared/rosterImport";
import { formatBytes } from "../shared/stats";
import { apiFetch } from "../lib/api";
import { useAuth } from "../contexts/AuthContext";
import {
  exportA4PagesToPdf,
  exportCertificateToPdf,
  exportCertificateToPng,
  exportMultipleCertificatesToPdf,
  generateQrDataUrl,
} from "../utils/pdfGenerator";
import { BookletPdfView } from "../components/pdf/PdfTemplates";
import { CertificateTemplate } from "../components/pdf/CertificateTemplate";
import type {
  ActivityRecord,
  AdminUserRow,
  BookletPayload,
  CertSettingsSummary,
  MediaFile,
  ProjectDocument,
  ProjectSettings,
  StorageStats,
  StudentCertificatePayload,
  StudentInfo,
  TeacherCertificateItem,
} from "../types/app";

type AdminTab = "roster" | "review" | "storage" | "settings";

const emptyStudentForm = {
  student_id: "",
  prefix: "นาย",
  first_name: "",
  last_name: "",
  grade: "ม.4",
  room: "1",
  program: "SMTE" as ProgramCode,
  target_school: TARGET_SCHOOL_NAMES[0] as string,
  activity_role: ACTIVITY_ROLES[0] as string,
  email: "",
};

export function AdminPage() {
  const { user, openLoginModal, refreshAuth } = useAuth();
  const [tab, setTab] = useState<AdminTab>("roster");
  const [students, setStudents] = useState<StudentInfo[]>([]);
  const [documents, setDocuments] = useState<ProjectDocument[]>([]);
  const [storage, setStorage] = useState<StorageStats | null>(null);
  const [admins, setAdmins] = useState<AdminUserRow[]>([]);
  const [bootstrapEmails, setBootstrapEmails] = useState<string[]>([]);

  // Filters
  const [search, setSearch] = useState("");
  const [filterProgram, setFilterProgram] = useState("all");
  const [filterGrade, setFilterGrade] = useState("all");
  const [filterRoom, setFilterRoom] = useState("all");
  const [filterSchool, setFilterSchool] = useState("all");
  const [filterStatus, setFilterStatus] = useState("all");

  // UI state
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [studentModalOpen, setStudentModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState(false);
  const [studentForm, setStudentForm] = useState(emptyStudentForm);
  const [importPreview, setImportPreview] = useState<RosterParseResult | null>(null);
  const [importing, setImporting] = useState(false);

  // Inspection Modal
  const [inspectData, setInspectData] = useState<{
    student: StudentInfo;
    record: ActivityRecord | null;
    media: MediaFile[];
  } | null>(null);
  const [reviewComment, setReviewComment] = useState("");
  const [reviewStars, setReviewStars] = useState<number>(5);
  const [reviewSaving, setReviewSaving] = useState(false);

  // Document form
  const [docForm, setDocForm] = useState({
    title: "",
    category: "เอกสารโครงการและคู่มือ",
    description: "",
    file_url: "",
    file_type: "link" as "pdf" | "docx" | "image" | "link" | "other",
  });
  const [uploadingDoc, setUploadingDoc] = useState(false);

  // Settings form
  const [settingsForm, setSettingsForm] = useState({
    is_submission_open: true,
    is_video_upload_enabled: true,
    google_client_id: "",
    r2_soft_limit_gb: 8,
    max_photos_per_student: 6,
    max_video_mb_per_student: 20,
    is_certificate_enabled: DEFAULT_CERT_SETTINGS.is_certificate_enabled,
    cert_prefix: DEFAULT_CERT_SETTINGS.cert_prefix,
    cert_year: DEFAULT_CERT_SETTINGS.cert_year,
    cert_start_number: DEFAULT_CERT_SETTINGS.cert_start_number,
    cert_issue_date: DEFAULT_CERT_SETTINGS.cert_issue_date,
    cert_signer_name: DEFAULT_CERT_SETTINGS.cert_signer_name,
    cert_signer_title: DEFAULT_CERT_SETTINGS.cert_signer_title,
  });
  const [resequencing, setResequencing] = useState(false);
  const [newAdminEmail, setNewAdminEmail] = useState("");
  const [newAdminName, setNewAdminName] = useState("");

  // PDF & Certificate Export
  const [pdfBooklet, setPdfBooklet] = useState<BookletPayload | null>(null);
  const [qrMap, setQrMap] = useState<Record<string, string>>({});
  const [pdfProgress, setPdfProgress] = useState<string | null>(null);
  const pdfRef = useRef<HTMLDivElement | null>(null);
  const [certPayload, setCertPayload] = useState<StudentCertificatePayload | null>(null);
  const [certQrUrl, setCertQrUrl] = useState("");
  const certRef = useRef<HTMLDivElement | null>(null);
  const [teacherCertBatch, setTeacherCertBatch] = useState<{
    items: TeacherCertificateItem[];
    settings: CertSettingsSummary;
    qrByEmail: Record<string, string>;
  } | null>(null);
  const teacherCertRef = useRef<HTMLDivElement | null>(null);

  const loadStudents = async () => {
    const params = new URLSearchParams();
    if (search.trim()) params.set("search", search.trim());
    if (filterProgram !== "all") params.set("program", filterProgram);
    if (filterGrade !== "all") params.set("grade", filterGrade);
    if (filterRoom !== "all") params.set("room", filterRoom);
    if (filterSchool !== "all") params.set("targetSchool", filterSchool);
    if (filterStatus !== "all") params.set("status", filterStatus);
    const res = await apiFetch<{ students: StudentInfo[] }>(`/api/admin/students?${params.toString()}`);
    setStudents(res.students);
  };

  const loadStorageAndDocs = async () => {
    const [stRes, docRes] = await Promise.all([
      apiFetch<StorageStats>("/api/admin/storage"),
      apiFetch<{ documents: ProjectDocument[] }>("/api/admin/documents"),
    ]);
    setStorage(stRes);
    setDocuments(docRes.documents);
    if (stRes.settings) {
      setSettingsForm({
        is_submission_open: Boolean(stRes.settings.is_submission_open),
        is_video_upload_enabled: Boolean(stRes.settings.is_video_upload_enabled),
        google_client_id: stRes.settings.google_client_id || "",
        r2_soft_limit_gb: Math.round((stRes.settings.r2_soft_limit_bytes / (1024 * 1024 * 1024)) * 10) / 10,
        max_photos_per_student: stRes.settings.max_photos_per_student,
        max_video_mb_per_student: Math.round(stRes.settings.max_video_bytes_per_student / (1024 * 1024)),
        is_certificate_enabled:
          stRes.settings.is_certificate_enabled !== undefined
            ? Boolean(stRes.settings.is_certificate_enabled)
            : DEFAULT_CERT_SETTINGS.is_certificate_enabled,
        cert_prefix: stRes.settings.cert_prefix || DEFAULT_CERT_SETTINGS.cert_prefix,
        cert_year: stRes.settings.cert_year || DEFAULT_CERT_SETTINGS.cert_year,
        cert_start_number: normalizeStartNumber(stRes.settings.cert_start_number ?? DEFAULT_CERT_SETTINGS.cert_start_number),
        cert_issue_date: stRes.settings.cert_issue_date || DEFAULT_CERT_SETTINGS.cert_issue_date,
        cert_signer_name: stRes.settings.cert_signer_name || DEFAULT_CERT_SETTINGS.cert_signer_name,
        cert_signer_title: stRes.settings.cert_signer_title || DEFAULT_CERT_SETTINGS.cert_signer_title,
      });
    }
  };

  const loadAdmins = async () => {
    const res = await apiFetch<{ admins: AdminUserRow[]; bootstrapEmails: string[] }>("/api/admin/admins");
    setAdmins(res.admins);
    setBootstrapEmails(res.bootstrapEmails);
  };

  useEffect(() => {
    if (!user?.isAdmin) return;
    void loadStudents().catch(() => {});
  }, [user?.isAdmin, search, filterProgram, filterGrade, filterRoom, filterSchool, filterStatus]);

  useEffect(() => {
    if (!user?.isAdmin) return;
    void loadStorageAndDocs().catch(() => {});
    void loadAdmins().catch(() => {});
  }, [user?.isAdmin]);

  if (!user) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <div className="rounded-2xl border border-slate-200 bg-white p-10 shadow-sm space-y-4">
          <Shield className="mx-auto h-10 w-10 text-blue-900" />
          <h1 className="text-2xl font-bold text-blue-950">สำหรับผู้ดูแลระบบ (Admin)</h1>
          <p className="text-sm text-slate-600">กรุณาเข้าสู่ระบบด้วยบัญชีครูผู้ดูแลระบบ</p>
          <button
            onClick={openLoginModal}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-900 px-6 py-3 text-sm font-semibold text-white"
          >
            <LogIn className="h-4 w-4" /> เข้าสู่ระบบ
          </button>
        </div>
      </div>
    );
  }

  if (!user.isAdmin) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-8 text-rose-900">
          <h2 className="text-lg font-bold">คุณไม่มีสิทธิ์เข้าถึงหน้าผู้ดูแลระบบ</h2>
          <p className="text-sm mt-1">เฉพาะอีเมลครูผู้ดูแลระบบที่ได้รับการอนุมัติเท่านั้น</p>
        </div>
      </div>
    );
  }

  const uniqueRooms = Array.from(new Set(students.map((s) => s.room))).sort((a, b) => a.localeCompare(b, "th"));

  const handleSaveStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      if (editingStudent) {
        await apiFetch(`/api/admin/students/${encodeURIComponent(studentForm.student_id)}`, {
          method: "PUT",
          body: JSON.stringify(studentForm),
        });
        setFeedback({ type: "success", text: `แก้ไขข้อมูลนักเรียน ${studentForm.student_id} เรียบร้อยแล้ว` });
      } else {
        await apiFetch("/api/admin/students", {
          method: "POST",
          body: JSON.stringify(studentForm),
        });
        setFeedback({ type: "success", text: `เพิ่มข้อมูลนักเรียน ${studentForm.student_id} เรียบร้อยแล้ว` });
      }
      setStudentModalOpen(false);
      await loadStudents();
    } catch (err) {
      setFeedback({ type: "error", text: err instanceof Error ? err.message : "บันทึกไม่สำเร็จ" });
    }
  };

  const handleDeleteStudent = async (s: StudentInfo) => {
    if (!window.confirm(`ยืนยันลบข้อมูลนักเรียน ${s.prefix}${s.first_name} ${s.last_name} (${s.student_id}) พร้อมไฟล์แนบทั้งหมด?`)) {
      return;
    }
    try {
      await apiFetch(`/api/admin/students/${encodeURIComponent(s.student_id)}`, { method: "DELETE" });
      setFeedback({ type: "success", text: `ลบข้อมูล ${s.student_id} เรียบร้อยแล้ว` });
      await loadStudents();
      await loadStorageAndDocs();
    } catch (err) {
      setFeedback({ type: "error", text: err instanceof Error ? err.message : "ลบข้อมูลไม่สำเร็จ" });
    }
  };

  const handleResetBind = async (s: StudentInfo) => {
    if (!window.confirm(`รีเซ็ตการผูกบัญชีอีเมลของ ${s.first_name} (${s.student_id})?`)) return;
    try {
      await apiFetch(`/api/admin/students/${encodeURIComponent(s.student_id)}/reset-bind`, { method: "POST" });
      setFeedback({ type: "success", text: `รีเซ็ตการผูกบัญชีของ ${s.student_id} เรียบร้อยแล้ว` });
      await loadStudents();
    } catch (err) {
      setFeedback({ type: "error", text: err instanceof Error ? err.message : "รีเซ็ตไม่สำเร็จ" });
    }
  };

  const handleDownloadTemplate = () => {
    const sampleRows = [
      {
        รหัสนักเรียน: "67001",
        คำนำหน้า: "นาย",
        ชื่อ: "สมชาย",
        นามสกุล: "ใจดี",
        ระดับชั้น: "ม.4",
        ห้อง: "1",
        แผนการเรียน: "SMTE",
        โรงเรียนเครือข่าย: "โรงเรียนเทศบาลสันป่ายางหลวง",
        บทบาทหน้าที่: "ทีมประจำฐานที่ 1 (SMTE : เวทมนตร์เคมี)",
        อีเมล: "67001@sby.ac.th",
      },
      {
        รหัสนักเรียน: "67002",
        คำนำหน้า: "นางสาว",
        ชื่อ: "สมหญิง",
        นามสกุล: "รักเรียน",
        ระดับชั้น: "ม.5",
        ห้อง: "2",
        แผนการเรียน: "STEM",
        โรงเรียนเครือข่าย: "โรงเรียนธนรัตน์วิทยา",
        บทบาทหน้าที่: "ทีมประจำฐานที่ 2 (STEM : วิศวกรน้อย)",
        อีเมล: "67002@sby.ac.th",
      },
    ];
    const ws = XLSX.utils.json_to_sheet(sampleRows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Students");
    XLSX.writeFile(wb, "Template_รายชื่อนักเรียน_SBY_SmartCamp_2026.xlsx");
  };

  const handleExportStudentsExcel = () => {
    const exportRows = students.map((s) => ({
      รหัสนักเรียน: s.student_id,
      คำนำหน้า: s.prefix,
      ชื่อ: s.first_name,
      นามสกุล: s.last_name,
      ระดับชั้น: s.grade,
      ห้อง: s.room,
      แผนการเรียน: s.program,
      โรงเรียนเครือข่าย: s.target_school,
      บทบาทหน้าที่: s.activity_role,
      อีเมล: s.bound_email || s.email,
      สถานะบันทึก: SUBMISSION_STATUS_META[s.submission_status].label,
      จำนวนรูปภาพ: s.photo_count ?? 0,
      จำนวนวิดีโอลิงก์: s.video_link_count ?? 0,
      จำนวนคลิปR2: s.video_file_count ?? 0,
      ประเมินโครงการแล้ว: s.has_evaluated === 1 ? "ประเมินแล้ว" : "ยังไม่ประเมิน",
      ดาวกำลังใจ: s.star_rating ? `${s.star_rating} ดาว (${getStarLevelMeta(s.star_rating)?.label || ""})` : "-",
      เลขที่เกียรติบัตร: s.cert_number || "-",
      ความเห็นครู: s.teacher_comment || "",
    }));
    const ws = XLSX.utils.json_to_sheet(exportRows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Summary");
    XLSX.writeFile(wb, "สถานะนักเรียน_SBY_SmartCamp_2026.xlsx");
  };

  const handleFileImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: "array" });
      const sheet = wb.Sheets[wb.SheetNames[0]];
      const jsonRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: "" });
      const result = parseRosterRows(jsonRows);
      setImportPreview(result);
    } catch {
      setFeedback({ type: "error", text: "ไม่สามารถอ่านไฟล์ Excel/CSV ได้ กรุณาตรวจสอบรูปแบบไฟล์" });
    }
  };

  const confirmImport = async () => {
    if (!importPreview?.validRows.length) return;
    setImporting(true);
    setFeedback(null);
    try {
      const res = await apiFetch<{ importedCount: number }>("/api/admin/students/import", {
        method: "POST",
        body: JSON.stringify({ rows: importPreview.validRows }),
      });
      setFeedback({ type: "success", text: `นำเข้าข้อมูลนักเรียนสำเร็จ ${res.importedCount} คน` });
      setImportPreview(null);
      await loadStudents();
    } catch (err) {
      setFeedback({ type: "error", text: err instanceof Error ? err.message : "นำเข้าข้อมูลไม่สำเร็จ" });
    } finally {
      setImporting(false);
    }
  };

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
        waitingEvaluation?: boolean;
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
        if (res.certificate) {
          setFeedback({
            type: "success",
            text: `อนุมัติผ่าน (${res.starRating} ดาว · ${starInfo?.label || ""}) และออกเกียรติบัตรเลขที่ ${res.certificate.cert_number} เรียบร้อยแล้ว`,
          });
        } else {
          setFeedback({
            type: "success",
            text: `อนุมัติผ่าน (${res.starRating} ดาว · ${starInfo?.label || ""}) เรียบร้อยแล้ว — ระบบจะออกเลขที่เกียรติบัตรทันทีเมื่อนักเรียนทำแบบประเมินโครงการครบ`,
          });
        }
      } else {
        setFeedback({ type: "success", text: "ส่งกลับให้นักเรียนปรับปรุงแก้ไขพร้อมคอมเมนต์เรียบร้อยแล้ว" });
      }
      setInspectData(null);
      await loadStudents();
    } catch (err) {
      setFeedback({ type: "error", text: err instanceof Error ? err.message : "บันทึกผลการตรวจไม่สำเร็จ" });
    } finally {
      setReviewSaving(false);
    }
  };

  const exportBooklet = async (booklet: BookletPayload, filename: string, mode: "pdf" | "print") => {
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
      if (mode === "print") {
        setPdfProgress(null);
        window.print();
        return;
      }
      if (!pdfRef.current) throw new Error("ไม่พบพื้นที่สร้าง PDF");
      await exportA4PagesToPdf(pdfRef.current, filename, (cur, total) => {
        setPdfProgress(`กำลังสร้างไฟล์ PDF หน้า ${cur} จาก ${total}...`);
      });
      setPdfProgress(null);
    } catch (err) {
      setPdfProgress(null);
      setFeedback({ type: "error", text: err instanceof Error ? err.message : "สร้าง PDF ไม่สำเร็จ" });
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
        `SBY_SmartCamp_${studentId}_รายบุคคล.pdf`,
        "pdf"
      );
    } catch (err) {
      setFeedback({ type: "error", text: err instanceof Error ? err.message : "ดึงข้อมูลรายบุคคลไม่สำเร็จ" });
    }
  };

  const handleExportStudentCertificate = async (studentId: string) => {
    setPdfProgress("กำลังสร้างเกียรติบัตร PDF...");
    try {
      const res = await apiFetch<StudentCertificatePayload>(
        `/api/admin/students/${encodeURIComponent(studentId)}/certificate`
      );
      if (!res.student || !res.certificate) {
        throw new Error("ไม่สามารถสร้างข้อมูลเกียรติบัตรได้");
      }
      const qr = await generateQrDataUrl(buildVerifyUrl(window.location.origin, res.certificate.verify_code));
      setCertQrUrl(qr);
      setCertPayload(res);
      await new Promise((r) => setTimeout(r, 260));
      if (!certRef.current) throw new Error("ไม่พบพื้นที่สร้างเกียรติบัตร");
      await exportCertificateToPdf(certRef.current, `เกียรติบัตร_SBY_Smart_Camp_2026_${studentId}.pdf`);
      await loadStudents();
    } catch (err) {
      setFeedback({ type: "error", text: err instanceof Error ? err.message : "ออกเกียรติบัตรไม่สำเร็จ" });
    } finally {
      setPdfProgress(null);
    }
  };

  const handleExportTeacherCertificate = async (email: string, mode: "pdf" | "png") => {
    setPdfProgress(mode === "pdf" ? "กำลังสร้างเกียรติบัตรครู (PDF)..." : "กำลังสร้างเกียรติบัตรครู (PNG)...");
    try {
      const res = await apiFetch<{
        teacher: TeacherCertificateItem["teacher"];
        certificate: TeacherCertificateItem["certificate"];
        settings: CertSettingsSummary;
      }>(`/api/admin/admins/${encodeURIComponent(email)}/certificate`);
      const qr = await generateQrDataUrl(buildVerifyUrl(window.location.origin, res.certificate.verify_code));
      setTeacherCertBatch({
        items: [{ teacher: res.teacher, certificate: res.certificate }],
        settings: res.settings,
        qrByEmail: { [res.teacher.email]: qr },
      });
      await new Promise((r) => setTimeout(r, 260));
      if (!teacherCertRef.current) throw new Error("ไม่พบพื้นที่สร้างเกียรติบัตรครู");
      const slug = (res.teacher.display_name || res.teacher.email.split("@")[0]).replace(/\s+/g, "_");
      if (mode === "pdf") {
        await exportCertificateToPdf(teacherCertRef.current, `เกียรติบัตรครู_${slug}.pdf`);
      } else {
        await exportCertificateToPng(teacherCertRef.current, `เกียรติบัตรครู_${slug}.png`);
      }
      await loadAdmins();
    } catch (err) {
      setFeedback({ type: "error", text: err instanceof Error ? err.message : "ออกเกียรติบัตรครูไม่สำเร็จ" });
    } finally {
      setPdfProgress(null);
    }
  };

  const handleExportAllTeacherCertificates = async () => {
    setPdfProgress("กำลังเตรียมเกียรติบัตรครูผู้ร่วมดำเนินการทั้งหมด...");
    try {
      const res = await apiFetch<{ items: TeacherCertificateItem[]; settings: CertSettingsSummary }>(
        "/api/admin/admins-certificates"
      );
      if (!res.items.length) {
        setFeedback({ type: "error", text: "ไม่พบรายชื่อครูในระบบ" });
        return;
      }
      const qrByEmail: Record<string, string> = {};
      for (const item of res.items) {
        qrByEmail[item.teacher.email] = await generateQrDataUrl(
          buildVerifyUrl(window.location.origin, item.certificate.verify_code)
        );
      }
      setTeacherCertBatch({ items: res.items, settings: res.settings, qrByEmail });
      await new Promise((r) => setTimeout(r, 320));
      if (!teacherCertRef.current) throw new Error("ไม่พบพื้นที่สร้างเกียรติบัตรครู");
      await exportMultipleCertificatesToPdf(
        teacherCertRef.current,
        `เกียรติบัตรครูผู้ร่วมดำเนินการ_SBY_Smart_Camp_2026_รวม_${res.items.length}_ท่าน.pdf`,
        (cur, total) => setPdfProgress(`กำลังสร้างเกียรติบัตรครู หน้า ${cur} จาก ${total}...`)
      );
      await loadAdmins();
      setFeedback({ type: "success", text: `ดาวน์โหลดเกียรติบัตรครูครบทั้ง ${res.items.length} ท่านเรียบร้อยแล้ว` });
    } catch (err) {
      setFeedback({ type: "error", text: err instanceof Error ? err.message : "สร้างไฟล์เกียรติบัตรรวมไม่สำเร็จ" });
    } finally {
      setPdfProgress(null);
    }
  };

  const handleExportFilteredBooklet = async (mode: "pdf" | "print") => {
    try {
      const params = new URLSearchParams();
      if (filterProgram !== "all") params.set("program", filterProgram);
      if (filterGrade !== "all") params.set("grade", filterGrade);
      if (filterRoom !== "all") params.set("room", filterRoom);
      if (filterSchool !== "all") params.set("targetSchool", filterSchool);
      if (filterStatus !== "all") params.set("status", filterStatus);
      const booklet = await apiFetch<BookletPayload>(`/api/admin/booklet?${params.toString()}`);
      await exportBooklet(booklet, "SBY_SmartCamp_2026_รวมเล่มผลงาน.pdf", mode);
    } catch (err) {
      setFeedback({ type: "error", text: err instanceof Error ? err.message : "ดึงข้อมูลรวมเล่มไม่สำเร็จ" });
    }
  };

  const handleUploadDocToR2 = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploadingDoc(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("mediaType", "document");
      const up = await apiFetch<{ media: MediaFile }>("/api/media/upload", { method: "POST", body: fd });
      const ext = file.name.split(".").pop()?.toLowerCase() || "";
      const fileType = ext === "pdf" ? "pdf" : ext === "docx" || ext === "doc" ? "docx" : file.type.startsWith("image/") ? "image" : "other";
      setDocForm((prev) => ({
        ...prev,
        title: prev.title || file.name.replace(/\.[^.]+$/, ""),
        file_url: up.media.url,
        file_type: fileType,
        size_bytes: up.media.size_bytes,
        r2_key: up.media.r2_key,
      } as typeof prev));
      await apiFetch("/api/admin/documents", {
        method: "POST",
        body: JSON.stringify({
          title: docForm.title || file.name.replace(/\.[^.]+$/, ""),
          category: docForm.category,
          description: docForm.description,
          file_url: up.media.url,
          download_name: file.name,
          r2_key: up.media.r2_key,
          file_type: fileType,
          size_bytes: up.media.size_bytes,
          is_visible: true,
        }),
      });
      setDocForm({ title: "", category: "เอกสารโครงการและคู่มือ", description: "", file_url: "", file_type: "link" });
      setFeedback({ type: "success", text: "อัปโหลดเอกสารโครงการขึ้น Cloudflare R2 เรียบร้อยแล้ว" });
      await loadStorageAndDocs();
    } catch (err) {
      setFeedback({ type: "error", text: err instanceof Error ? err.message : "อัปโหลดเอกสารไม่สำเร็จ" });
    } finally {
      setUploadingDoc(false);
    }
  };

  const handleAddDocLink = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch("/api/admin/documents", {
        method: "POST",
        body: JSON.stringify({ ...docForm, is_visible: true }),
      });
      setDocForm({ title: "", category: "เอกสารโครงการและคู่มือ", description: "", file_url: "", file_type: "link" });
      setFeedback({ type: "success", text: "เพิ่มลิงก์เอกสารเรียบร้อยแล้ว" });
      await loadStorageAndDocs();
    } catch (err) {
      setFeedback({ type: "error", text: err instanceof Error ? err.message : "เพิ่มเอกสารไม่สำเร็จ" });
    }
  };

  const saveSettingsRequest = async () => {
    await apiFetch("/api/admin/settings", {
      method: "PUT",
      body: JSON.stringify({
        is_submission_open: settingsForm.is_submission_open,
        is_video_upload_enabled: settingsForm.is_video_upload_enabled,
        google_client_id: settingsForm.google_client_id,
        r2_soft_limit_bytes: Math.round(settingsForm.r2_soft_limit_gb * 1024 * 1024 * 1024),
        max_photos_per_student: settingsForm.max_photos_per_student,
        max_video_bytes_per_student: settingsForm.max_video_mb_per_student * 1024 * 1024,
        is_certificate_enabled: settingsForm.is_certificate_enabled,
        cert_prefix: settingsForm.cert_prefix,
        cert_year: settingsForm.cert_year,
        cert_start_number: normalizeStartNumber(settingsForm.cert_start_number),
        cert_issue_date: settingsForm.cert_issue_date,
        cert_signer_name: settingsForm.cert_signer_name,
        cert_signer_title: settingsForm.cert_signer_title,
      }),
    });
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await saveSettingsRequest();
      await refreshAuth();
      await loadStorageAndDocs();
      setFeedback({ type: "success", text: "บันทึกการตั้งค่าระบบเรียบร้อยแล้ว" });
    } catch (err) {
      setFeedback({ type: "error", text: err instanceof Error ? err.message : "บันทึกการตั้งค่าไม่สำเร็จ" });
    }
  };

  const handleResequenceCertificates = async () => {
    const startNum = normalizeStartNumber(settingsForm.cert_start_number);
    const teacherCnt = admins.length;
    const previewTeacherStart = formatCertificateNumber(settingsForm.cert_prefix, startNum, settingsForm.cert_year);
    const previewStudentStart = formatCertificateNumber(
      settingsForm.cert_prefix,
      startNum + teacherCnt,
      settingsForm.cert_year
    );
    const confirmed = window.confirm(
      `ยืนยันบันทึกค่าตั้งค่าและจัดเรียงเลขที่เกียรติบัตรทั้งหมดใหม่?\n\n` +
        `• ครูผู้ร่วมดำเนินการ (${teacherCnt} ท่าน): เริ่มที่ ${previewTeacherStart}\n` +
        `• นักเรียนจิตอาสา: เริ่มต่อที่ ${previewStudentStart}\n\n` +
        `เลขที่และรหัส QR ของเกียรติบัตรที่เคยออกแล้วทั้งหมดจะถูกปรับให้ตรงตามหมายเลขอนุมัติใหม่นี้`
    );
    if (!confirmed) return;
    setResequencing(true);
    setFeedback(null);
    try {
      await saveSettingsRequest();
      const res = await apiFetch<{
        teacherCount: number;
        studentCount: number;
        teacherFirstNumber: string | null;
        teacherLastNumber: string | null;
        nextStudentNumber: string;
      }>("/api/admin/certificates/resequence", { method: "POST" });
      await Promise.all([loadStorageAndDocs(), loadAdmins(), loadStudents()]);
      setFeedback({
        type: "success",
        text: `จัดเรียงเลขที่เกียรติบัตรใหม่เรียบร้อย: ครู ${res.teacherCount} ท่าน (${res.teacherFirstNumber} – ${res.teacherLastNumber}), นักเรียนเริ่มที่ ${res.nextStudentNumber} (อัปเดตนักเรียนที่ออกแล้ว ${res.studentCount} คน)`,
      });
    } catch (err) {
      setFeedback({ type: "error", text: err instanceof Error ? err.message : "จัดเรียงเลขที่เกียรติบัตรใหม่ไม่สำเร็จ" });
    } finally {
      setResequencing(false);
    }
  };

  const handleAddAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiFetch<{ added: boolean; certificate?: { cert_number: string } }>("/api/admin/admins", {
        method: "POST",
        body: JSON.stringify({ email: newAdminEmail, display_name: newAdminName, role: "admin" }),
      });
      setNewAdminEmail("");
      setNewAdminName("");
      await loadAdmins();
      setFeedback({
        type: "success",
        text: res.certificate
          ? `เพิ่มรายชื่อครูและออกเลขที่เกียรติบัตร ${res.certificate.cert_number} เรียบร้อยแล้ว`
          : "เพิ่มผู้ดูแลระบบร่วมเรียบร้อยแล้ว",
      });
    } catch (err) {
      setFeedback({ type: "error", text: err instanceof Error ? err.message : "เพิ่มผู้ดูแลระบบไม่สำเร็จ" });
    }
  };

  const r2Pct = storage ? Math.min(100, (storage.totalBytes / R2_FREE_TIER_LIMIT_BYTES) * 100) : 0;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      <div className="rounded-2xl bg-gradient-to-r from-slate-900 via-blue-950 to-indigo-900 p-6 text-white shadow-sm no-print">
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Shield className="h-6 w-6 text-amber-300" />
          ระบบจัดการสำหรับผู้ดูแลระบบ (Admin Panel)
        </h1>
        <p className="text-sm text-sky-100 mt-1">
          จัดการทะเบียนนักเรียน ตรวจสอบงานรายบุคคล ดาวน์โหลด PDF รายบุคคล/รวมเล่ม และควบคุมโควตาฟรี Cloudflare R2
        </p>

        <div className="flex flex-wrap gap-2 mt-5">
          {[
            { id: "roster" as AdminTab, label: "ทะเบียนนักเรียน & นำเข้า", icon: Users },
            { id: "review" as AdminTab, label: "ตรวจสอบงาน & PDF", icon: ClipboardList },
            { id: "storage" as AdminTab, label: "เอกสาร & โควตา R2", icon: HardDrive },
            { id: "settings" as AdminTab, label: "ตั้งค่าระบบ & Admin", icon: Settings },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
                  tab === t.id ? "bg-amber-400 text-blue-950" : "bg-white/10 text-white hover:bg-white/20"
                }`}
              >
                <Icon className="h-4 w-4" />
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {feedback && (
        <div
          className={`flex items-center justify-between gap-2 rounded-xl border px-4 py-3 text-sm no-print ${
            feedback.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-rose-200 bg-rose-50 text-rose-800"
          }`}
        >
          <span className="flex items-center gap-2">
            {feedback.type === "success" ? <CheckCircle2 className="h-4 w-4" /> : <AlertCircle className="h-4 w-4" />}
            {feedback.text}
          </span>
          <button onClick={() => setFeedback(null)}><X className="h-4 w-4" /></button>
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

      {/* TAB 1 & 2 SHARED FILTER BAR */}
      {(tab === "roster" || tab === "review") && (
        <div className="space-y-4 no-print">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
            <div className="flex flex-wrap gap-2">
              <div className="relative flex-1 min-w-[220px]">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="ค้นหารหัส ชื่อ นามสกุล หรืออีเมล..."
                  className="w-full rounded-xl border border-slate-300 pl-9 pr-3 py-2 text-sm"
                />
              </div>
              <select value={filterProgram} onChange={(e) => setFilterProgram(e.target.value)} className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm">
                <option value="all">ทุกแผนฯ</option>
                {PROGRAMS.map((p) => <option key={p.code} value={p.code}>{p.name}</option>)}
              </select>
              <select value={filterGrade} onChange={(e) => setFilterGrade(e.target.value)} className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm">
                <option value="all">ทุกชั้น</option>
                {GRADES.map((g) => <option key={g} value={g}>{g}</option>)}
              </select>
              <select value={filterRoom} onChange={(e) => setFilterRoom(e.target.value)} className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm">
                <option value="all">ทุกห้อง</option>
                {uniqueRooms.map((r) => <option key={r} value={r}>ห้อง {r}</option>)}
              </select>
              <select value={filterSchool} onChange={(e) => setFilterSchool(e.target.value)} className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm">
                <option value="all">ทุกโรงเรียน</option>
                {TARGET_SCHOOL_NAMES.map((s) => <option key={s} value={s}>{s.replace("โรงเรียน", "รร.")}</option>)}
              </select>
              <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)} className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm">
                <option value="all">ทุกสถานะ</option>
                <option value="not_started">ยังไม่บันทึก</option>
                <option value="draft">ฉบับร่าง</option>
                <option value="submitted">ส่งแล้ว</option>
                <option value="reviewed">ตรวจแล้ว</option>
              </select>
            </div>

            {tab === "roster" ? (
              <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
                <button
                  onClick={() => {
                    setEditingStudent(false);
                    setStudentForm(emptyStudentForm);
                    setStudentModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-blue-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800"
                >
                  <Plus className="h-4 w-4" /> เพิ่มนักเรียน
                </button>
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800">
                  <Upload className="h-4 w-4" /> นำเข้า Excel / CSV
                  <input type="file" accept=".xlsx,.xls,.csv" onChange={handleFileImport} className="hidden" />
                </label>
                <button
                  onClick={handleDownloadTemplate}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Download className="h-4 w-4" /> ดาวน์โหลด Template Excel
                </button>
                <button
                  onClick={handleExportStudentsExcel}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Download className="h-4 w-4" /> ส่งออก Excel ({students.length} คน)
                </button>
              </div>
            ) : (
              <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
                <button
                  onClick={() => void handleExportFilteredBooklet("pdf")}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-blue-900 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
                >
                  <FileDown className="h-4 w-4" /> ดาวน์โหลด PDF รวมเล่ม (ตามตัวกรอง)
                </button>
                <button
                  onClick={() => void handleExportFilteredBooklet("print")}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Printer className="h-4 w-4" /> พิมพ์เล่มรวม Vector PDF
                </button>
              </div>
            )}
          </div>

          {/* Excel Import Preview */}
          {importPreview && (
            <div className="rounded-2xl border border-emerald-300 bg-emerald-50 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-emerald-950">
                  ตรวจสอบข้อมูลก่อนนำเข้า: ผ่าน {importPreview.validRows.length} รายการ / พบข้อผิดพลาด {importPreview.errors.length} รายการ
                </h3>
                <button onClick={() => setImportPreview(null)} className="text-slate-500 hover:text-slate-800">
                  <X className="h-4 w-4" />
                </button>
              </div>
              {importPreview.errors.length > 0 && (
                <div className="rounded-lg bg-rose-50 border border-rose-200 p-3 text-xs text-rose-800 max-h-28 overflow-y-auto space-y-0.5">
                  {importPreview.errors.map((err, i) => (
                    <p key={i}>แถวที่ {err.rowNumber}: {err.message}</p>
                  ))}
                </div>
              )}
              <div className="flex justify-end gap-2">
                <button onClick={() => setImportPreview(null)} className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs">
                  ยกเลิก
                </button>
                <button
                  disabled={!importPreview.validRows.length || importing}
                  onClick={() => void confirmImport()}
                  className="rounded-lg bg-emerald-700 px-4 py-1.5 text-xs font-bold text-white hover:bg-emerald-800 disabled:opacity-50"
                >
                  {importing ? "กำลังนำเข้า..." : `ยืนยันนำเข้า ${importPreview.validRows.length} คน`}
                </button>
              </div>
            </div>
          )}

          {/* Students Table */}
          <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-x-auto">
            <table className="w-full min-w-[920px] text-sm border-collapse">
              <thead>
                <tr className="bg-slate-100 text-xs text-slate-600 border-b border-slate-200">
                  <th className="px-4 py-3 text-left font-semibold">รหัส</th>
                  <th className="px-4 py-3 text-left font-semibold">ชื่อ–สกุล</th>
                  <th className="px-3 py-3 font-semibold">ชั้น/แผนฯ</th>
                  <th className="px-3 py-3 text-left font-semibold">โรงเรียนเครือข่าย</th>
                  <th className="px-3 py-3 font-semibold">สื่อ (รูป/คลิป)</th>
                  <th className="px-3 py-3 font-semibold">สถานะ</th>
                  <th className="px-3 py-3 font-semibold">ประเมิน</th>
                  <th className="px-4 py-3 text-right font-semibold">จัดการ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {students.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-10 text-center text-slate-500">
                      ไม่พบข้อมูลนักเรียน — กดปุ่ม &ldquo;เพิ่มนักเรียน&rdquo; หรือ &ldquo;นำเข้า Excel / CSV&rdquo; เพื่อเริ่มต้น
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
                            <div
                              className="mt-1 flex items-center justify-center gap-0.5"
                              title={getStarLevelMeta(s.star_rating)?.label || ""}
                            >
                              {[1, 2, 3, 4, 5].map((n) => (
                                <Star
                                  key={n}
                                  className={`h-3 w-3 ${
                                    n <= (s.star_rating ?? 0)
                                      ? "fill-amber-400 text-amber-500"
                                      : "text-slate-200"
                                  }`}
                                />
                              ))}
                            </div>
                          )}
                          {s.cert_number && (
                            <p className="mt-0.5 text-[10px] font-mono text-amber-800">{s.cert_number}</p>
                          )}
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
                              className="rounded-lg border border-slate-200 bg-white p-1.5 text-blue-800 hover:bg-blue-50"
                              title="ตรวจสอบรายละเอียด"
                            >
                              <Eye className="h-4 w-4" />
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
                                title={
                                  s.cert_number
                                    ? `ดาวน์โหลดเกียรติบัตร (${s.cert_number})`
                                    : "ออกและดาวน์โหลดเกียรติบัตร PDF"
                                }
                              >
                                <Award className="h-4 w-4" />
                              </button>
                            )}
                            {tab === "roster" && (
                              <>
                                <button
                                  onClick={() => {
                                    setEditingStudent(true);
                                    setStudentForm({
                                      student_id: s.student_id,
                                      prefix: s.prefix,
                                      first_name: s.first_name,
                                      last_name: s.last_name,
                                      grade: s.grade,
                                      room: s.room,
                                      program: s.program,
                                      target_school: s.target_school,
                                      activity_role: s.activity_role,
                                      email: s.email,
                                    });
                                    setStudentModalOpen(true);
                                  }}
                                  className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-100"
                                  title="แก้ไข"
                                >
                                  <Edit3 className="h-4 w-4" />
                                </button>
                                {s.bound_email && (
                                  <button
                                    onClick={() => void handleResetBind(s)}
                                    className="rounded-lg border border-slate-200 bg-white p-1.5 text-amber-600 hover:bg-amber-50"
                                    title="รีเซ็ตการผูกบัญชีอีเมล"
                                  >
                                    <Unlink className="h-4 w-4" />
                                  </button>
                                )}
                                <button
                                  onClick={() => void handleDeleteStudent(s)}
                                  className="rounded-lg border border-slate-200 bg-white p-1.5 text-rose-600 hover:bg-rose-50"
                                  title="ลบ"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              </>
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
      )}

      {/* TAB 3: Documents & R2 Free-Tier Quota Meter */}
      {tab === "storage" && (
        <div className="space-y-6 no-print">
          {storage && (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div>
                  <h2 className="text-base font-bold text-blue-950 flex items-center gap-2">
                    <HardDrive className="h-5 w-5 text-sky-600" />
                    มิเตอร์พื้นที่จัดเก็บ Cloudflare R2 (Free Tier 10 GB)
                  </h2>
                  <p className="text-xs text-slate-500">
                    เพดานความปลอดภัย (Quota Guard): {formatBytes(storage.softLimitBytes)} · ไฟล์ทั้งหมดใน R2: {storage.fileCount} ไฟล์
                  </p>
                </div>
                <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800">
                  ใช้ไป {formatBytes(storage.totalBytes)} / 10 GB ({r2Pct.toFixed(2)}%)
                </span>
              </div>
              <div className="h-3.5 rounded-full bg-slate-100 overflow-hidden border border-slate-200">
                <div
                  className={`h-full transition-all ${r2Pct > 80 ? "bg-rose-500" : r2Pct > 55 ? "bg-amber-500" : "bg-sky-600"}`}
                  style={{ width: r2Pct > 0 ? `${Math.max(1, r2Pct)}%` : "0%" }}
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-3 text-xs">
                <div className="rounded-xl bg-sky-50 border border-sky-100 p-3">
                  <p className="text-sky-700">ภาพถ่ายกิจกรรมนักเรียน</p>
                  <p className="text-lg font-bold text-sky-950">{formatBytes(storage.photoBytes)}</p>
                </div>
                <div className="rounded-xl bg-violet-50 border border-violet-100 p-3">
                  <p className="text-violet-700">คลิปวิดีโอสั้นที่อัปโหลดตรง</p>
                  <p className="text-lg font-bold text-violet-950">{formatBytes(storage.videoBytes)}</p>
                </div>
                <div className="rounded-xl bg-amber-50 border border-amber-100 p-3">
                  <p className="text-amber-700">เอกสารโครงการ (อัปโหลดเพิ่ม)</p>
                  <p className="text-lg font-bold text-amber-950">{formatBytes(storage.documentBytes)}</p>
                </div>
              </div>
            </div>
          )}

          {/* Add Document */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
            <h2 className="text-base font-bold text-blue-950">เพิ่มเอกสารโครงการใหม่ (อัปโหลดขึ้น R2 หรือแนบลิงก์)</h2>
            <form onSubmit={handleAddDocLink} className="grid gap-3 sm:grid-cols-2">
              <input
                value={docForm.title}
                onChange={(e) => setDocForm((p) => ({ ...p, title: e.target.value }))}
                placeholder="ชื่อเอกสาร"
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                required
              />
              <select
                value={docForm.category}
                onChange={(e) => setDocForm((p) => ({ ...p, category: e.target.value }))}
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="เอกสารโครงการและคู่มือ">เอกสารโครงการและคู่มือ</option>
                <option value="หนังสือขออนุเคราะห์จัดกิจกรรม">หนังสือขออนุเคราะห์จัดกิจกรรม</option>
                <option value="โปสเตอร์และกำหนดการ">โปสเตอร์และกำหนดการ</option>
                <option value="เอกสารเพิ่มเติม">เอกสารเพิ่มเติม</option>
              </select>
              <input
                value={docForm.description}
                onChange={(e) => setDocForm((p) => ({ ...p, description: e.target.value }))}
                placeholder="คำอธิบายสั้น ๆ"
                className="sm:col-span-2 rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                value={docForm.file_url}
                onChange={(e) => setDocForm((p) => ({ ...p, file_url: e.target.value }))}
                placeholder="วางลิงก์ภายนอก (https://...) หรือกดอัปโหลดไฟล์ด้านขวา"
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                required
              />
              <div className="flex gap-2">
                <button type="submit" className="flex-1 rounded-xl bg-blue-900 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800">
                  + เพิ่มลิงก์เอกสาร
                </button>
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-sky-700 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-800">
                  {uploadingDoc ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                  อัปโหลดไฟล์
                  <input type="file" onChange={handleUploadDocToR2} className="hidden" />
                </label>
              </div>
            </form>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
            <div className="bg-slate-50 border-b border-slate-200 px-5 py-3 text-sm font-bold text-blue-950">
              รายการเอกสารในศูนย์ข้อมูล ({documents.length} รายการ)
            </div>
            <div className="divide-y divide-slate-100">
              {documents.map((doc) => (
                <div key={doc.id} className="flex items-center justify-between gap-4 px-5 py-3 text-sm">
                  <div className="flex items-center gap-3 min-w-0">
                    <FileText className="h-5 w-5 text-blue-700 shrink-0" />
                    <div className="min-w-0">
                      <p className="font-medium text-slate-900 truncate">{doc.title}</p>
                      <p className="text-xs text-slate-500">{doc.category} · {doc.file_type.toUpperCase()} {doc.r2_key ? "(R2)" : "(Static/Link)"}</p>
                    </div>
                  </div>
                  <button
                    onClick={async () => {
                      if (!window.confirm(`ลบเอกสาร "${doc.title}"?`)) return;
                      await apiFetch(`/api/admin/documents/${doc.id}`, { method: "DELETE" });
                      await loadStorageAndDocs();
                    }}
                    className="rounded-lg border border-slate-200 p-1.5 text-rose-600 hover:bg-rose-50"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: Settings & Co-Admins */}
      {tab === "settings" && (
        <div className="grid gap-6 lg:grid-cols-2 no-print">
          <form onSubmit={handleSaveSettings} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
            <h2 className="text-base font-bold text-blue-950">ตั้งค่าระบบและโควตาความปลอดภัย</h2>

            <label className="flex items-center justify-between rounded-xl border border-slate-200 p-3 cursor-pointer">
              <div>
                <p className="text-sm font-medium text-slate-800">เปิดรับการส่งบันทึกและแบบประเมิน</p>
                <p className="text-xs text-slate-500">หากปิด นักเรียนจะไม่สามารถแก้ไขหรือส่งงานใหม่ได้</p>
              </div>
              <input
                type="checkbox"
                checked={settingsForm.is_submission_open}
                onChange={(e) => setSettingsForm((p) => ({ ...p, is_submission_open: e.target.checked }))}
                className="h-5 w-5 accent-blue-900"
              />
            </label>

            <label className="flex items-center justify-between rounded-xl border border-slate-200 p-3 cursor-pointer">
              <div>
                <p className="text-sm font-medium text-slate-800">อนุญาตอัปโหลดคลิปวิดีโอสั้นลง R2 โดยตรง</p>
                <p className="text-xs text-slate-500">แนะนำให้เปิดไว้หากพื้นที่ R2 ยังเหลือมาก หรือปิดเพื่อใช้ลิงก์อย่างเดียว</p>
              </div>
              <input
                type="checkbox"
                checked={settingsForm.is_video_upload_enabled}
                onChange={(e) => setSettingsForm((p) => ({ ...p, is_video_upload_enabled: e.target.checked }))}
                className="h-5 w-5 accent-blue-900"
              />
            </label>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Google OAuth Client ID (สาธารณะ ไม่ใช่ Secret)</label>
              <input
                value={settingsForm.google_client_id}
                onChange={(e) => setSettingsForm((p) => ({ ...p, google_client_id: e.target.value }))}
                placeholder="xxxxxxxxxx.apps.googleusercontent.com"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono"
              />
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">เพดาน R2 (GB)</label>
                <input
                  type="number"
                  step="0.5"
                  min="1"
                  max="10"
                  value={settingsForm.r2_soft_limit_gb}
                  onChange={(e) => setSettingsForm((p) => ({ ...p, r2_soft_limit_gb: Number(e.target.value) }))}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">รูปสูงสุด/คน</label>
                <input
                  type="number"
                  min="1"
                  max="15"
                  value={settingsForm.max_photos_per_student}
                  onChange={(e) => setSettingsForm((p) => ({ ...p, max_photos_per_student: Number(e.target.value) }))}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">คลิปสูงสุด (MB/คน)</label>
                <input
                  type="number"
                  min="5"
                  max="100"
                  value={settingsForm.max_video_mb_per_student}
                  onChange={(e) => setSettingsForm((p) => ({ ...p, max_video_mb_per_student: Number(e.target.value) }))}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-sm font-bold text-amber-950 flex items-center gap-1.5">
                  <Award className="h-4 w-4 text-amber-600" />
                  ตั้งค่าเกียรติบัตรอิเล็กทรอนิกส์ (E-Certificate)
                </p>
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-amber-900 cursor-pointer">
                  <span>เปิดให้ดาวน์โหลด</span>
                  <input
                    type="checkbox"
                    checked={settingsForm.is_certificate_enabled}
                    onChange={(e) => setSettingsForm((p) => ({ ...p, is_certificate_enabled: e.target.checked }))}
                    className="h-4 w-4 accent-amber-600"
                  />
                </label>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">คำนำหน้าเลขที่เกียรติบัตร</label>
                  <input
                    value={settingsForm.cert_prefix}
                    onChange={(e) => setSettingsForm((p) => ({ ...p, cert_prefix: e.target.value }))}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">หมายเลขเริ่มต้น</label>
                  <input
                    type="number"
                    min="1"
                    max="999999"
                    value={settingsForm.cert_start_number}
                    onChange={(e) =>
                      setSettingsForm((p) => ({ ...p, cert_start_number: Math.max(1, Number(e.target.value) || 1) }))
                    }
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">ปี พ.ศ. เกียรติบัตร</label>
                  <input
                    value={settingsForm.cert_year}
                    onChange={(e) => setSettingsForm((p) => ({ ...p, cert_year: e.target.value }))}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div className="rounded-lg border border-amber-200 bg-white px-3 py-2 text-xs text-slate-700 space-y-1">
                <p>
                  <strong>ตัวอย่างเลขที่ครู ({admins.length} ท่าน):</strong>{" "}
                  <span className="font-mono text-blue-900">
                    {formatCertificateNumber(
                      settingsForm.cert_prefix,
                      normalizeStartNumber(settingsForm.cert_start_number),
                      settingsForm.cert_year
                    )}
                    {admins.length > 1
                      ? ` – ${formatCertificateNumber(
                          settingsForm.cert_prefix,
                          normalizeStartNumber(settingsForm.cert_start_number) + admins.length - 1,
                          settingsForm.cert_year
                        )}`
                      : ""}
                  </span>
                </p>
                <p>
                  <strong>ตัวอย่างเลขที่นักเรียน (เริ่มต่อจากครู):</strong>{" "}
                  <span className="font-mono text-emerald-800">
                    {formatCertificateNumber(
                      settingsForm.cert_prefix,
                      normalizeStartNumber(settingsForm.cert_start_number) + admins.length,
                      settingsForm.cert_year
                    )}{" "}
                    เป็นต้นไป
                  </span>
                </p>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">ข้อความวันที่ออกเกียรติบัตร</label>
                <input
                  value={settingsForm.cert_issue_date}
                  onChange={(e) => setSettingsForm((p) => ({ ...p, cert_issue_date: e.target.value }))}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">ชื่อผู้ลงนามเกียรติบัตร</label>
                  <input
                    value={settingsForm.cert_signer_name}
                    onChange={(e) => setSettingsForm((p) => ({ ...p, cert_signer_name: e.target.value }))}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">ตำแหน่งผู้ลงนาม</label>
                  <input
                    value={settingsForm.cert_signer_title}
                    onChange={(e) => setSettingsForm((p) => ({ ...p, cert_signer_title: e.target.value }))}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div className="pt-1 border-t border-amber-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <p className="text-[11px] text-amber-900">
                  เมื่อได้รับอนุมัติเลขที่จริงจากฝ่ายวิชาการ ให้กรอกหมายเลขเริ่มต้นด้านบนแล้วกดปุ่มนี้เพื่ออัปเดตเลขที่ทั้งหมดให้ตรงกัน
                </p>
                <button
                  type="button"
                  disabled={resequencing}
                  onClick={() => void handleResequenceCertificates()}
                  className="shrink-0 rounded-xl border border-amber-400 bg-amber-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-amber-700 disabled:opacity-50 transition"
                >
                  {resequencing ? "กำลังจัดเรียง..." : "บันทึกและจัดเรียงเลขที่ทั้งหมดใหม่"}
                </button>
              </div>
            </div>

            <button type="submit" className="w-full rounded-xl bg-blue-900 py-2.5 text-sm font-bold text-white hover:bg-blue-800">
              บันทึกการตั้งค่า
            </button>
          </form>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-blue-950">
                  จัดการครูผู้ดูแลระบบร่วม / เกียรติบัตรครูผู้ร่วมดำเนินการ ({admins.length} ท่าน)
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  ครูทุกท่านในรายการด้านล่างสามารถดาวน์โหลดเกียรติบัตรได้ที่หน้า “เกียรติบัตร” หรือดาวน์โหลดจากตรงนี้ได้ทันที
                </p>
              </div>
              {admins.length > 0 && (
                <button
                  type="button"
                  onClick={() => void handleExportAllTeacherCertificates()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-amber-700 shrink-0 transition"
                >
                  <Award className="h-4 w-4" />
                  ดาวน์โหลดเกียรติบัตรครูทั้งหมด (PDF รวม {admins.length} ท่าน)
                </button>
              )}
            </div>
            {user.isSuperAdmin && (
              <form onSubmit={handleAddAdmin} className="grid gap-2 sm:grid-cols-12">
                <input
                  type="email"
                  required
                  value={newAdminEmail}
                  onChange={(e) => setNewAdminEmail(e.target.value)}
                  placeholder="teacher@sby.ac.th"
                  className="sm:col-span-5 rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  value={newAdminName}
                  onChange={(e) => setNewAdminName(e.target.value)}
                  placeholder="ชื่อ–สกุลครู"
                  className="sm:col-span-4 rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
                <button type="submit" className="sm:col-span-3 rounded-xl bg-emerald-700 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-800">
                  + เพิ่ม Admin
                </button>
              </form>
            )}

            <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
              {admins.map((a) => {
                const isBootstrap = bootstrapEmails.includes(a.email.toLowerCase());
                return (
                  <div key={a.email} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
                    <div className="min-w-0">
                      <p className="font-medium text-slate-900">{a.display_name || a.email}</p>
                      <p className="text-xs text-slate-500">
                        {a.email} · {a.role}
                        {a.cert_number && (
                          <span className="ml-2 inline-block rounded bg-amber-50 border border-amber-200 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                            เลขที่ {a.cert_number}
                          </span>
                        )}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => void handleExportTeacherCertificate(a.email, "pdf")}
                        className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100 transition"
                        title="ดาวน์โหลดเกียรติบัตร PDF (A4 แนวนอน)"
                      >
                        <Award className="h-3.5 w-3.5 text-amber-600" />
                        PDF
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleExportTeacherCertificate(a.email, "png")}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 transition"
                        title="ดาวน์โหลดเกียรติบัตรภาพ PNG"
                      >
                        PNG
                      </button>
                      {user.isSuperAdmin && !isBootstrap && (
                        <button
                          type="button"
                          onClick={async () => {
                            await apiFetch(`/api/admin/admins/${encodeURIComponent(a.email)}`, { method: "DELETE" });
                            await loadAdmins();
                          }}
                          className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50"
                          title="ลบออกจากรายการ"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Add/Edit Student Modal */}
      {studentModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm no-print">
          <form onSubmit={handleSaveStudent} className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-blue-950">{editingStudent ? "แก้ไขข้อมูลนักเรียน" : "เพิ่มนักเรียนใหม่"}</h3>
              <button type="button" onClick={() => setStudentModalOpen(false)}><X className="h-5 w-5" /></button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                required
                disabled={editingStudent}
                value={studentForm.student_id}
                onChange={(e) => setStudentForm((p) => ({ ...p, student_id: e.target.value }))}
                placeholder="รหัสนักเรียน"
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
              />
              <input
                value={studentForm.prefix}
                onChange={(e) => setStudentForm((p) => ({ ...p, prefix: e.target.value }))}
                placeholder="คำนำหน้า (นาย/นางสาว)"
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                required
                value={studentForm.first_name}
                onChange={(e) => setStudentForm((p) => ({ ...p, first_name: e.target.value }))}
                placeholder="ชื่อ"
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                required
                value={studentForm.last_name}
                onChange={(e) => setStudentForm((p) => ({ ...p, last_name: e.target.value }))}
                placeholder="นามสกุล"
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <select
                value={studentForm.grade}
                onChange={(e) => setStudentForm((p) => ({ ...p, grade: e.target.value }))}
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {GRADES.map((g) => <option key={g} value={g}>{g}</option>)}
              </select>
              <input
                required
                value={studentForm.room}
                onChange={(e) => setStudentForm((p) => ({ ...p, room: e.target.value }))}
                placeholder="ห้อง (เช่น 1)"
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <select
                value={studentForm.program}
                onChange={(e) => setStudentForm((p) => ({ ...p, program: e.target.value as ProgramCode }))}
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {PROGRAMS.map((p) => <option key={p.code} value={p.code}>{p.name}</option>)}
              </select>
              <input
                type="email"
                value={studentForm.email}
                onChange={(e) => setStudentForm((p) => ({ ...p, email: e.target.value }))}
                placeholder="อีเมล @sby.ac.th (ถ้ามี)"
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <select
                value={studentForm.target_school}
                onChange={(e) => setStudentForm((p) => ({ ...p, target_school: e.target.value }))}
                className="sm:col-span-2 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {TARGET_SCHOOL_NAMES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
              <select
                value={studentForm.activity_role}
                onChange={(e) => setStudentForm((p) => ({ ...p, activity_role: e.target.value }))}
                className="sm:col-span-2 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {ACTIVITY_ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setStudentModalOpen(false)} className="rounded-xl border border-slate-300 px-4 py-2 text-sm">
                ยกเลิก
              </button>
              <button type="submit" className="rounded-xl bg-blue-900 px-5 py-2 text-sm font-bold text-white hover:bg-blue-800">
                บันทึก
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Individual Inspection & Review Modal */}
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
                        เกณฑ์ระดับที่เลือก: <strong>{STAR_LEVELS[reviewStars]?.label}</strong> —{" "}
                        {STAR_LEVELS[reviewStars]?.description}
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
                          <strong className="text-emerald-700">ทำแบบประเมินแล้ว ✓ (อนุมัติแล้วจะได้เลขเกียรติบัตรทันที)</strong>
                        ) : (
                          <strong className="text-amber-700">ยังไม่ทำแบบประเมิน (ออกเลขเกียรติบัตรทันทีเมื่อนักเรียนประเมินเสร็จ)</strong>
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

      {/* Off-screen / Print-only PDF Render Area */}
      {pdfBooklet && (
        <div
          ref={pdfRef}
          className="print-only-container"
          style={{ position: "fixed", left: "-10000px", top: 0, width: "794px", zIndex: -1 }}
        >
          <BookletPdfView booklet={pdfBooklet} qrMap={qrMap} includeCover={pdfBooklet.entries.length > 1} />
        </div>
      )}

      {/* Off-screen Certificate Render Area */}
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

      {/* Off-screen Teacher Certificates Render Area (Single or All-in-One Batch) */}
      {teacherCertBatch && teacherCertBatch.items.length > 0 && (
        <div
          ref={teacherCertRef}
          className="print-only-container"
          style={{ position: "fixed", left: "-10000px", top: 0, width: "1123px", zIndex: -1 }}
        >
          {teacherCertBatch.items.map((item) => (
            <CertificateTemplate
              key={item.teacher.email}
              teacher={item.teacher}
              certificate={item.certificate}
              settings={teacherCertBatch.settings}
              qrDataUrl={teacherCertBatch.qrByEmail[item.teacher.email] || ""}
            />
          ))}
        </div>
      )}
    </div>
  );
}
