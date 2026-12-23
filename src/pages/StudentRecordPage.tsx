import { useEffect, useRef, useState } from "react";
import {
  Camera,
  Video,
  Link2,
  Trash2,
  Save,
  Send,
  FileDown,
  Printer,
  CheckCircle2,
  AlertCircle,
  Loader2,
  LogIn,
  BookOpenCheck,
  ExternalLink,
  MessageSquare,
  Award,
  ArrowRight,
  Star,
} from "lucide-react";
import { getStarLevelMeta } from "../shared/certificate";
import type { PageRoute } from "../components/Navbar";
import {
  ACTIVITY_PHOTO_GALLERY_URL,
  ACTIVITY_ROLES,
  DEFAULT_MAX_PHOTOS_PER_STUDENT,
  DEFAULT_MAX_VIDEO_BYTES_PER_STUDENT,
  SUBMISSION_STATUS_META,
  TARGET_SCHOOL_NAMES,
  TARGET_SCHOOLS,
} from "../shared/projectData";
import { detectVideoPlatform, getVideoEmbedUrl, isSafeHttpUrl, type VideoLinkItem } from "../shared/authRules";
import { formatBytes } from "../shared/stats";
import { apiFetch } from "../lib/api";
import { useAuth } from "../contexts/AuthContext";
import { compressImageForCamp } from "../utils/imageCompression";
import { exportA4PagesToPdf, generateQrDataUrl } from "../utils/pdfGenerator";
import { BookletPdfView } from "../components/pdf/PdfTemplates";
import { AdminActivityMonitor } from "../components/admin/AdminActivityMonitor";
import type { ActivityRecord, BookletPayload, MediaFile, ProjectSettings, StudentInfo } from "../types/app";

export function StudentRecordPage({ onNavigate }: { onNavigate?: (page: PageRoute) => void }) {
  const { user, openLoginModal } = useAuth();
  const [student, setStudent] = useState<StudentInfo | null>(null);
  const [hasEvaluated, setHasEvaluated] = useState(false);
  const [settings, setSettings] = useState<ProjectSettings | null>(null);
  const [media, setMedia] = useState<MediaFile[]>([]);
  const [targetSchool, setTargetSchool] = useState<string>(TARGET_SCHOOL_NAMES[0]);
  const [activityRole, setActivityRole] = useState<string>(ACTIVITY_ROLES[0]);
  const [planningText, setPlanningText] = useState("");
  const [preparationText, setPreparationText] = useState("");
  const [executionText, setExecutionText] = useState("");
  const [learningReflection, setLearningReflection] = useState("");
  const [obstaclesSolutions, setObstaclesSolutions] = useState("");
  const [impressionText, setImpressionText] = useState("");
  const [suggestionsText, setSuggestionsText] = useState("");
  const [videoLinks, setVideoLinks] = useState<VideoLinkItem[]>([]);
  const [recordStatus, setRecordStatus] = useState<"not_started" | "draft" | "submitted" | "reviewed">("not_started");
  const [teacherComment, setTeacherComment] = useState("");
  const [reviewedBy, setReviewedBy] = useState<string | null>(null);
  const [starRating, setStarRating] = useState(0);

  const [newVideoTitle, setNewVideoTitle] = useState("");
  const [newVideoUrl, setNewVideoUrl] = useState("");

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [savedCaptionId, setSavedCaptionId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Booklet / PDF export state
  const [pdfBooklet, setPdfBooklet] = useState<BookletPayload | null>(null);
  const [qrMap, setQrMap] = useState<Record<string, string>>({});
  const [pdfProgress, setPdfProgress] = useState<string | null>(null);
  const pdfContainerRef = useRef<HTMLDivElement | null>(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const [meRes, pubRes] = await Promise.all([
        apiFetch<{ student: StudentInfo | null; record: ActivityRecord | null; media: MediaFile[]; evaluation: unknown }>("/api/student/me"),
        apiFetch<{ settings: ProjectSettings | null }>("/api/public/overview"),
      ]);
      setSettings(pubRes.settings);
      setHasEvaluated(Boolean(meRes.evaluation));
      if (meRes.student) {
        setStudent(meRes.student);
        setTargetSchool(meRes.record?.target_school || meRes.student.target_school || TARGET_SCHOOL_NAMES[0]);
        setActivityRole(meRes.record?.activity_role || meRes.student.activity_role || ACTIVITY_ROLES[0]);
        setRecordStatus(meRes.student.submission_status);
      }
      if (meRes.record) {
        setPlanningText(meRes.record.planning_text || "");
        setPreparationText(meRes.record.preparation_text || "");
        setExecutionText(meRes.record.execution_text || "");
        setLearningReflection(meRes.record.learning_reflection || "");
        setObstaclesSolutions(meRes.record.obstacles_solutions || "");
        setImpressionText(meRes.record.impression_text || "");
        setSuggestionsText(meRes.record.suggestions_text || "");
        setVideoLinks(meRes.record.video_links || []);
        setTeacherComment(meRes.record.teacher_comment || "");
        setReviewedBy(meRes.record.reviewed_by || null);
        setStarRating(meRes.record.star_rating || 0);
      }
      setMedia(meRes.media || []);
    } catch (e) {
      setFeedback({ type: "error", text: e instanceof Error ? e.message : "โหลดข้อมูลไม่สำเร็จ" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user?.student) {
      void loadData();
    }
  }, [user?.student?.student_id]);

  if (!user) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <div className="rounded-2xl border border-slate-200 bg-white p-10 shadow-sm space-y-4">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-100 text-indigo-700">
            <BookOpenCheck className="h-7 w-7" />
          </div>
          <h1 className="text-2xl font-bold text-blue-950">บันทึกผลการเข้าร่วมกิจกรรมและออก PDF รวมเล่ม</h1>
          <p className="text-sm text-slate-600">
            กรุณาเข้าสู่ระบบด้วยบัญชี Google ของโรงเรียน (<strong>@sby.ac.th</strong>) เพื่อบันทึกการวางแผน การจัดเตรียม การเข้าร่วม ความประทับใจ แนบภาพถ่าย/วิดีโอ และดาวน์โหลดเอกสาร PDF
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
      return <AdminActivityMonitor />;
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

  const activeStudent = user.student;
  const photos = media.filter((m) => m.media_type === "photo");
  const videoFiles = media.filter((m) => m.media_type === "video");
  const maxPhotos = settings?.max_photos_per_student ?? DEFAULT_MAX_PHOTOS_PER_STUDENT;
  const maxVideoBytes = settings?.max_video_bytes_per_student ?? DEFAULT_MAX_VIDEO_BYTES_PER_STUDENT;
  const isVideoUploadEnabled = settings ? Boolean(settings.is_video_upload_enabled) : true;
  const usedVideoBytes = videoFiles.reduce((sum, f) => sum + f.size_bytes, 0);

  const handleSave = async (status: "draft" | "submitted") => {
    setSaving(true);
    setFeedback(null);
    try {
      // Ensure any edited photo/video captions are saved to D1 alongside the record
      await Promise.all(
        media.map((m) =>
          apiFetch(`/api/media/${m.id}`, {
            method: "PATCH",
            body: JSON.stringify({ caption: m.caption || "" }),
          }).catch(() => {})
        )
      );

      const res = await apiFetch<{ record: ActivityRecord }>("/api/student/record", {
        method: "PUT",
        body: JSON.stringify({
          targetSchool,
          activityRole,
          planningText,
          preparationText,
          executionText,
          learningReflection,
          obstaclesSolutions,
          impressionText,
          suggestionsText,
          videoLinks,
          status,
        }),
      });
      if (res.record) {
        setRecordStatus(res.record.status);
        setVideoLinks(res.record.video_links || []);
      }
      setFeedback({
        type: "success",
        text: status === "submitted" ? "ยืนยันส่งข้อมูลบันทึกกิจกรรมเรียบร้อยแล้ว" : "บันทึกฉบับร่างเรียบร้อยแล้ว",
      });
      if (status === "submitted") window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (e) {
      setFeedback({ type: "error", text: e instanceof Error ? e.message : "บันทึกข้อมูลไม่สำเร็จ" });
    } finally {
      setSaving(false);
    }
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = "";
    if (!files.length) return;
    setUploadingPhoto(true);
    setFeedback(null);
    try {
      let currentCount = photos.length;
      for (const raw of files) {
        if (currentCount >= maxPhotos) {
          setFeedback({ type: "error", text: `อัปโหลดภาพถ่ายได้สูงสุด ${maxPhotos} ภาพ` });
          break;
        }
        const compressed = await compressImageForCamp(raw, 1600, 0.82);
        const fd = new FormData();
        fd.append("file", compressed.file);
        fd.append("mediaType", "photo");
        fd.append("caption", "");
        fd.append("studentId", activeStudent.student_id);
        const res = await apiFetch<{ media: MediaFile }>("/api/media/upload", {
          method: "POST",
          body: fd,
        });
        setMedia((prev) => [...prev, res.media]);
        currentCount++;
      }
      setFeedback({
        type: "success",
        text: "อัปโหลดภาพถ่ายเรียบร้อยแล้ว — สามารถพิมพ์คำบรรยายใต้ภาพแต่ละรูปเพื่อแสดงในเอกสาร PDF ได้ทันที",
      });
    } catch (err) {
      setFeedback({ type: "error", text: err instanceof Error ? err.message : "อัปโหลดภาพไม่สำเร็จ" });
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleVideoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploadingVideo(true);
    setFeedback(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("mediaType", "video");
      fd.append("caption", file.name.replace(/\.[^.]+$/, ""));
      fd.append("studentId", activeStudent.student_id);
      const res = await apiFetch<{ media: MediaFile }>("/api/media/upload", {
        method: "POST",
        body: fd,
      });
      setMedia((prev) => [...prev, res.media]);
      setFeedback({ type: "success", text: "อัปโหลดคลิปวิดีโอสั้นไปยัง Cloudflare R2 เรียบร้อยแล้ว" });
    } catch (err) {
      setFeedback({ type: "error", text: err instanceof Error ? err.message : "อัปโหลดคลิปวิดีโอไม่สำเร็จ" });
    } finally {
      setUploadingVideo(false);
    }
  };

  const handleCaptionUpdate = async (id: string, caption: string) => {
    setMedia((prev) => prev.map((m) => (m.id === id ? { ...m, caption } : m)));
    try {
      await apiFetch(`/api/media/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ caption }),
      });
      setSavedCaptionId(id);
      window.setTimeout(() => {
        setSavedCaptionId((cur) => (cur === id ? null : cur));
      }, 1800);
    } catch {
      // silent retry on next edit
    }
  };

  const handleDeleteMedia = async (id: string) => {
    if (!window.confirm("ต้องการลบไฟล์นี้ใช่หรือไม่? (จะลบออกจาก R2 Storage ถาวร)")) return;
    try {
      await apiFetch(`/api/media/${id}`, { method: "DELETE" });
      setMedia((prev) => prev.filter((m) => m.id !== id));
    } catch (err) {
      setFeedback({ type: "error", text: err instanceof Error ? err.message : "ลบไฟล์ไม่สำเร็จ" });
    }
  };

  const handleAddVideoLink = () => {
    const url = newVideoUrl.trim();
    const title = newVideoTitle.trim() || "วิดีโอกิจกรรม";
    if (!isSafeHttpUrl(url)) {
      setFeedback({ type: "error", text: "กรุณาระบุลิงก์วิดีโอที่ถูกต้อง (ขึ้นต้นด้วย https://)" });
      return;
    }
    const item: VideoLinkItem = {
      id: `vl-${Date.now()}`,
      title,
      url,
      platform: detectVideoPlatform(url),
    };
    setVideoLinks((prev) => [...prev, item]);
    setNewVideoTitle("");
    setNewVideoUrl("");
  };

  const prepareBookletAndExport = async (
    scope: "self" | "classroom" | "school",
    mode: "pdf" | "print"
  ) => {
    setFeedback(null);
    setPdfProgress("กำลังเตรียมข้อมูลเอกสารและสร้าง QR Code...");
    try {
      let booklet: BookletPayload;
      if (scope === "self" && student) {
        booklet = {
          title: `รายงานผลการเข้าร่วมกิจกรรม — ${student.prefix}${student.first_name} ${student.last_name}`,
          subtitle: `${student.grade}/${student.room} (${student.program}) | ${targetSchool}`,
          entries: [
            {
              student: { ...student, target_school: targetSchool, activity_role: activityRole, submission_status: recordStatus },
              record: {
                student_id: student.student_id,
                target_school: targetSchool,
                activity_role: activityRole,
                planning_text: planningText,
                preparation_text: preparationText,
                execution_text: executionText,
                learning_reflection: learningReflection,
                obstacles_solutions: obstaclesSolutions,
                impression_text: impressionText,
                suggestions_text: suggestionsText,
                video_links: videoLinks,
                status: recordStatus === "reviewed" ? "reviewed" : recordStatus === "submitted" ? "submitted" : "draft",
                teacher_comment: teacherComment,
                reviewed_by: reviewedBy,
                reviewed_at: null,
                submitted_at: null,
                updated_at: new Date().toISOString(),
              },
              media,
            },
          ],
        };
      } else {
        booklet = await apiFetch<BookletPayload>(`/api/student/booklet?scope=${scope}`);
      }

      if (!booklet.entries.length) {
        setPdfProgress(null);
        setFeedback({ type: "error", text: "ยังไม่มีข้อมูลบันทึกกิจกรรมในขอบเขตที่เลือกสำหรับรวมเล่ม" });
        return;
      }

      const qrEntries: Record<string, string> = {};
      for (const entry of booklet.entries) {
        for (const vl of entry.record?.video_links || []) {
          const k = `link:${vl.url}`;
          if (!qrEntries[k]) qrEntries[k] = await generateQrDataUrl(vl.url);
        }
        for (const mf of entry.media.filter((m) => m.media_type === "video")) {
          const absUrl = `${window.location.origin}${mf.url}`;
          qrEntries[`file:${mf.id}`] = await generateQrDataUrl(absUrl);
        }
      }

      setQrMap(qrEntries);
      setPdfBooklet(booklet);

      // Wait for React render
      await new Promise((r) => setTimeout(r, 250));

      if (mode === "print") {
        setPdfProgress(null);
        window.print();
        return;
      }

      if (!pdfContainerRef.current) throw new Error("ไม่พบพื้นที่สร้าง PDF");
      const filename =
        scope === "self"
          ? `SBY_SmartCamp_${activeStudent.student_id}_รายงานรายบุคคล.pdf`
          : scope === "classroom"
          ? `SBY_SmartCamp_รวมเล่ม_${activeStudent.grade}-${activeStudent.room}_${activeStudent.program}.pdf`
          : `SBY_SmartCamp_รวมเล่มทีม_${targetSchool.replace("โรงเรียน", "")}.pdf`;

      await exportA4PagesToPdf(pdfContainerRef.current, filename, (cur, total) => {
        setPdfProgress(`กำลังสร้างไฟล์ PDF หน้า ${cur} จาก ${total}...`);
      });
      setPdfProgress(null);
    } catch (err) {
      setPdfProgress(null);
      setFeedback({ type: "error", text: err instanceof Error ? err.message : "สร้างเอกสาร PDF ไม่สำเร็จ" });
    }
  };

  const statusMeta = SUBMISSION_STATUS_META[recordStatus];

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 space-y-6">
      {/* Header Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-blue-950 via-indigo-900 to-sky-800 p-6 text-white shadow-sm no-print">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-2xl font-bold">บันทึกผลการเข้าร่วมกิจกรรม</h1>
              <span className={`rounded-full px-3 py-0.5 text-xs font-bold border ${statusMeta.badgeClass}`}>
                {statusMeta.label}
              </span>
            </div>
            <p className="text-sm text-sky-100 mt-1">
              {user.student.prefix}{user.student.first_name} {user.student.last_name} · รหัส {user.student.student_id} · ชั้น {user.student.grade}/{user.student.room} ({user.student.program})
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => void prepareBookletAndExport("self", "pdf")}
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-bold text-blue-950 hover:bg-amber-300 transition"
            >
              <FileDown className="h-4 w-4" /> PDF ของฉัน
            </button>
            <button
              onClick={() => void prepareBookletAndExport("classroom", "pdf")}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 border border-white/25 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/25 transition"
            >
              <FileDown className="h-4 w-4" /> รวมเล่มห้อง
            </button>
            <button
              onClick={() => void prepareBookletAndExport("school", "pdf")}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 border border-white/25 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/25 transition"
            >
              <FileDown className="h-4 w-4" /> รวมเล่มทีมโรงเรียน
            </button>
            <button
              onClick={() => void prepareBookletAndExport("classroom", "print")}
              title="พิมพ์หรือบันทึกเป็น Vector PDF ความเร็วสูง"
              className="inline-flex items-center gap-1 rounded-xl border border-white/25 px-2.5 py-2 text-xs text-sky-100 hover:bg-white/15"
            >
              <Printer className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {(teacherComment || (recordStatus === "reviewed" && starRating > 0)) && (
        <div
          className={`rounded-2xl border p-4 flex items-start gap-3 no-print ${
            recordStatus === "reviewed"
              ? "border-emerald-200 bg-emerald-50"
              : "border-amber-300 bg-amber-50"
          }`}
        >
          <MessageSquare
            className={`h-5 w-5 shrink-0 mt-0.5 ${recordStatus === "reviewed" ? "text-emerald-700" : "text-amber-700"}`}
          />
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <p className={`text-xs font-bold ${recordStatus === "reviewed" ? "text-emerald-800" : "text-amber-900"}`}>
                {recordStatus === "reviewed"
                  ? "ผลการตรวจสอบและคำชื่นชมจากครู"
                  : "ครูส่งกลับให้แก้ไขเพิ่มเติม"}
                {reviewedBy ? ` (${reviewedBy})` : ""}
              </p>
              {recordStatus === "reviewed" && getStarLevelMeta(starRating) && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 border border-amber-300 px-2.5 py-0.5 text-xs font-bold text-amber-900">
                  <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-600" />
                  {getStarLevelMeta(starRating)!.stars} ดาว · {getStarLevelMeta(starRating)!.label}
                </span>
              )}
            </div>
            {teacherComment && (
              <p
                className={`text-sm whitespace-pre-wrap ${
                  recordStatus === "reviewed" ? "text-emerald-950" : "text-amber-950"
                }`}
              >
                {teacherComment}
              </p>
            )}
          </div>
        </div>
      )}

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

      {(recordStatus === "submitted" || recordStatus === "reviewed") && onNavigate && (
        <div
          className={`rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 no-print ${
            recordStatus === "reviewed" && hasEvaluated
              ? "border-amber-300 bg-gradient-to-r from-amber-50 to-yellow-50"
              : "border-sky-200 bg-sky-50"
          }`}
        >
          <div className="flex items-center gap-3">
            <Award
              className={`h-6 w-6 shrink-0 ${
                recordStatus === "reviewed" && hasEvaluated ? "text-amber-600" : "text-sky-700"
              }`}
            />
            <div>
              <p className="text-sm font-bold text-slate-900">
                {recordStatus === "reviewed" && hasEvaluated
                  ? "ครูอนุมัติผ่านและคุณทำแบบประเมินครบแล้ว — รับเกียรติบัตรได้ทันที!"
                  : !hasEvaluated
                  ? "ส่งบันทึกกิจกรรมแล้ว! ขั้นตอนถัดไป: ทำแบบประเมินโครงการ (และรอครูตรวจอนุมัติเพื่อรับเกียรติบัตร)"
                  : "ส่งบันทึกกิจกรรมและแบบประเมินครบแล้ว — รอครูตรวจสอบและอนุมัติผ่านเพื่อรับเกียรติบัตร"}
              </p>
              <p className="text-xs text-slate-600">
                {recordStatus === "reviewed" && hasEvaluated
                  ? "ดาวน์โหลดเกียรติบัตรอิเล็กทรอนิกส์ (PDF A4 / PNG) พร้อมดาวและระดับผลการประเมินได้ทันที"
                  : "เมื่อครูตรวจอนุมัติผ่าน ระบบจะออกเลขที่เกียรติบัตรพร้อมระดับดาว 1–5 ดาวให้โดยอัตโนมัติ"}
              </p>
            </div>
          </div>
          <button
            onClick={() => onNavigate(!hasEvaluated ? "evaluate" : "certificate")}
            className={`shrink-0 inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white transition ${
              recordStatus === "reviewed" && hasEvaluated
                ? "bg-amber-600 hover:bg-amber-700"
                : "bg-sky-700 hover:bg-sky-800"
            }`}
          >
            {recordStatus === "reviewed" && hasEvaluated
              ? "ไปรับเกียรติบัตร"
              : !hasEvaluated
              ? "ทำแบบประเมินโครงการ"
              : "ดูสถานะเกียรติบัตร"}
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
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

      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
          กำลังโหลดข้อมูลบันทึกกิจกรรม...
        </div>
      ) : (
        <div className="space-y-6 no-print">
          {/* Section 0: Assignment info */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">โรงเรียนเครือข่ายที่ไปจัดกิจกรรม</label>
              <select
                value={targetSchool}
                onChange={(e) => setTargetSchool(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-blue-500 focus:outline-none"
              >
                {TARGET_SCHOOL_NAMES.map((name) => (
                  <option key={name} value={name}>{name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">บทบาทหน้าที่ในทีม</label>
              <select
                value={activityRole}
                onChange={(e) => setActivityRole(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-blue-500 focus:outline-none"
              >
                {ACTIVITY_ROLES.map((role) => (
                  <option key={role} value={role}>{role}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Sections 1-4 Text Areas */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-5">
            <h2 className="text-base font-bold text-blue-950 border-b border-slate-100 pb-2">
              เนื้อหาบันทึกผลการปฏิบัติงานและสะท้อนผล
            </h2>

            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1">
                1. การวางแผนกิจกรรม <span className="text-rose-500">*</span>
              </label>
              <p className="text-xs text-slate-500 mb-1.5">อธิบายการประชุมวางแผน เป้าหมาย การแบ่งหน้าที่ในทีม และการออกแบบใบภารกิจ/สื่อการเรียนรู้</p>
              <textarea
                rows={4}
                value={planningText}
                onChange={(e) => setPlanningText(e.target.value)}
                className="w-full rounded-xl border border-slate-300 p-3 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                placeholder="บันทึกขั้นตอนการวางแผนของตนเองและทีม..."
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1">
                2. การจัดเตรียมอุปกรณ์และซักซ้อม <span className="text-rose-500">*</span>
              </label>
              <p className="text-xs text-slate-500 mb-1.5">อธิบายการจัดเตรียมวัสดุอุปกรณ์ การทดลองซ้อมจับเวลา 25 นาที/ฐาน และการตรวจสอบความปลอดภัย</p>
              <textarea
                rows={4}
                value={preparationText}
                onChange={(e) => setPreparationText(e.target.value)}
                className="w-full rounded-xl border border-slate-300 p-3 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                placeholder="บันทึกการจัดเตรียมอุปกรณ์และการซักซ้อมก่อนวันจัดงาน..."
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1">
                3. การเข้าร่วมและดำเนินกิจกรรม <span className="text-rose-500">*</span>
              </label>
              <p className="text-xs text-slate-500 mb-1.5">อธิบายการปฏิบัติงานจริง ณ โรงเรียนเครือข่าย การมีส่วนร่วมของน้องประถม และผลงานที่ทำได้ดี</p>
              <textarea
                rows={4}
                value={executionText}
                onChange={(e) => setExecutionText(e.target.value)}
                className="w-full rounded-xl border border-slate-300 p-3 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                placeholder="บันทึกสิ่งที่ได้ลงมือทำจริงในวันค่าย..."
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-sm font-semibold text-slate-800 mb-1">
                  สิ่งที่ได้เรียนรู้จากการสื่อสารกับน้อง
                </label>
                <textarea
                  rows={3}
                  value={learningReflection}
                  onChange={(e) => setLearningReflection(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 p-3 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                  placeholder="ทักษะการอธิบาย การแก้ปัญหาเฉพาะหน้า..."
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-800 mb-1">
                  อุปสรรคที่พบและวิธีแก้ไข
                </label>
                <textarea
                  rows={3}
                  value={obstaclesSolutions}
                  onChange={(e) => setObstaclesSolutions(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 p-3 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                  placeholder="เช่น เวลาไม่พอ อุปกรณ์ขัดข้อง และวิธีแก้ไข..."
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1">
                4. ความประทับใจ <span className="text-rose-500">*</span>
              </label>
              <textarea
                rows={3}
                value={impressionText}
                onChange={(e) => setImpressionText(e.target.value)}
                className="w-full rounded-xl border border-slate-300 p-3 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                placeholder="ความรู้สึก ความภาคภูมิใจ และช่วงเวลาที่ประทับใจที่สุดในกิจกรรม..."
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1">
                ข้อเสนอแนะสำหรับการจัดค่ายครั้งต่อไป
              </label>
              <textarea
                rows={2}
                value={suggestionsText}
                onChange={(e) => setSuggestionsText(e.target.value)}
                className="w-full rounded-xl border border-slate-300 p-3 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                placeholder="ข้อเสนอแนะเพิ่มเติม (ถ้ามี)"
              />
            </div>
          </div>

          {/* Photo Gallery Uploader (R2) */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-blue-950 flex items-center gap-2">
                  <Camera className="h-5 w-5 text-sky-600" />
                  ภาพถ่ายกิจกรรม ({photos.length}/{maxPhotos} ภาพ)
                </h2>
                <p className="text-xs text-slate-500">ระบบบีบอัดภาพอัตโนมัติ (คมชัดระดับพิมพ์ A4) และจัดเก็บบน Cloudflare R2</p>
              </div>
              <label
                className={`inline-flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition w-fit ${
                  photos.length >= maxPhotos || uploadingPhoto
                    ? "bg-slate-200 text-slate-500 cursor-not-allowed"
                    : "bg-sky-700 text-white hover:bg-sky-800"
                }`}
              >
                {uploadingPhoto ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />}
                {uploadingPhoto ? "กำลังบีบอัดและอัปโหลด..." : "เพิ่มภาพถ่าย"}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                  disabled={photos.length >= maxPhotos || uploadingPhoto}
                  onChange={handlePhotoUpload}
                  className="hidden"
                />
              </label>
            </div>

            {/* Google Drive Activity Photo Gallery Helper */}
            {(() => {
              const matchedSchool = TARGET_SCHOOLS.find((s) => s.name === targetSchool);
              return (
                <div className="rounded-xl border border-sky-200 bg-gradient-to-r from-sky-50 to-indigo-50/70 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <p className="text-xs sm:text-sm font-bold text-blue-950">
                      คลังภาพถ่ายกิจกรรมจาก Google Drive (ดาวน์โหลดนำไปแนบในบันทึกได้)
                    </p>
                    <p className="text-xs text-slate-600">
                      นักเรียนสามารถเปิดโฟลเดอร์รวมภาพกิจกรรมที่จัดเก็บไว้ เลือกดาวน์โหลดรูปที่ต้องการ แล้วนำมาอัปโหลดประกอบบันทึกของตนเองด้านล่างได้ทันที
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2 shrink-0">
                    {matchedSchool && (
                      <a
                        href={matchedSchool.photoGalleryUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-xl bg-blue-900 px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-blue-800 transition"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        ภาพ {matchedSchool.shortName}
                      </a>
                    )}
                    <a
                      href={ACTIVITY_PHOTO_GALLERY_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-xl border border-blue-300 bg-white px-3.5 py-2 text-xs font-semibold text-blue-900 hover:bg-blue-50 transition"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      คลังภาพรวม 4 โรงเรียน
                    </a>
                  </div>
                </div>
              );
            })()}

            {photos.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center text-xs text-slate-500">
                ยังไม่มีภาพถ่ายประกอบ — กดปุ่ม &ldquo;เพิ่มภาพถ่าย&rdquo; เพื่อแนบรูปภาพกิจกรรม (สูงสุด {maxPhotos} ภาพ)
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {photos.map((p, idx) => (
                  <div key={p.id} className="rounded-xl border border-slate-200 overflow-hidden bg-slate-50 flex flex-col">
                    <div className="relative h-44 bg-slate-100 flex items-center justify-center">
                      <img src={p.url} alt={p.caption || `ภาพที่ ${idx + 1}`} className="h-full w-full object-contain" />
                      <button
                        onClick={() => void handleDeleteMedia(p.id)}
                        className="absolute right-2 top-2 rounded-lg bg-slate-900/70 p-1.5 text-white hover:bg-rose-600 transition"
                        title="ลบภาพ"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                      <span className="absolute left-2 bottom-2 rounded bg-slate-900/70 px-2 py-0.5 text-[10px] text-white">
                        {formatBytes(p.size_bytes)}
                      </span>
                    </div>
                    <div className="p-2.5 space-y-1">
                      <div className="flex items-center justify-between text-[11px]">
                        <label className="font-semibold text-slate-700">คำบรรยายภาพที่ {idx + 1}</label>
                        {savedCaptionId === p.id ? (
                          <span className="text-emerald-600 font-medium">บันทึกแล้ว ✓</span>
                        ) : (
                          <span className="text-slate-400">แสดงใน PDF</span>
                        )}
                      </div>
                      <input
                        value={p.caption}
                        maxLength={250}
                        onChange={(e) => setMedia((prev) => prev.map((m) => (m.id === p.id ? { ...m, caption: e.target.value } : m)))}
                        onBlur={(e) => void handleCaptionUpdate(p.id, e.target.value)}
                        placeholder={`พิมพ์คำบรรยายภาพที่ ${idx + 1} เช่น บรรยากาศกิจกรรมฐาน...`}
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Videos: External Links + Optional R2 Short Clip Upload */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-5">
            <h2 className="text-base font-bold text-blue-950 flex items-center gap-2">
              <Video className="h-5 w-5 text-violet-600" />
              วิดีโอประกอบ (แปลงเป็น QR Code ในเอกสาร PDF อัตโนมัติ)
            </h2>

            {/* Link Adder */}
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-3">
              <p className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                <Link2 className="h-4 w-4 text-blue-700" />
                แนบลิงก์วิดีโอ (แนะนำ — Google Drive @sby.ac.th, YouTube, TikTok, Canva · ไม่ใช้พื้นที่ R2)
              </p>
              <div className="grid gap-2 sm:grid-cols-12">
                <input
                  value={newVideoTitle}
                  onChange={(e) => setNewVideoTitle(e.target.value)}
                  placeholder="ชื่อคลิป เช่น สรุปกิจกรรมฐาน SMTE"
                  className="sm:col-span-4 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                />
                <input
                  value={newVideoUrl}
                  onChange={(e) => setNewVideoUrl(e.target.value)}
                  placeholder="https://drive.google.com/... หรือ https://youtu.be/..."
                  className="sm:col-span-6 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                />
                <button
                  type="button"
                  onClick={handleAddVideoLink}
                  className="sm:col-span-2 rounded-xl bg-blue-900 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-800"
                >
                  + เพิ่มลิงก์
                </button>
              </div>
            </div>

            {videoLinks.length > 0 && (
              <div className="grid gap-3 sm:grid-cols-2">
                {videoLinks.map((vl) => {
                  const embed = getVideoEmbedUrl(vl.url);
                  return (
                    <div key={vl.id} className="rounded-xl border border-slate-200 p-3 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-900 truncate">{vl.title}</p>
                          <a
                            href={vl.url}
                            target="_blank"
                            rel="noreferrer"
                            className="text-xs text-blue-700 hover:underline inline-flex items-center gap-1 truncate max-w-full"
                          >
                            <ExternalLink className="h-3 w-3 shrink-0" /> {vl.url}
                          </a>
                        </div>
                        <button
                          type="button"
                          onClick={() => setVideoLinks((prev) => prev.filter((x) => x.id !== vl.id))}
                          className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                      {embed && (
                        <iframe
                          src={embed}
                          title={vl.title}
                          className="h-40 w-full rounded-lg border border-slate-200 bg-black"
                          allowFullScreen
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Direct Short Video Upload to R2 */}
            <div className="border-t border-slate-100 pt-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-slate-700">
                    หรืออัปโหลดคลิปสั้นลง Cloudflare R2 โดยตรง ({formatBytes(usedVideoBytes)} / {formatBytes(maxVideoBytes)})
                  </p>
                  <p className="text-[11px] text-slate-500">รองรับไฟล์ MP4, WebM, MOV เพื่อช่วยคุมให้อยู่ในโควตาฟรี 10 GB</p>
                </div>
                {isVideoUploadEnabled ? (
                  <label
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-violet-300 bg-violet-50 px-3.5 py-2 text-xs font-semibold text-violet-800 hover:bg-violet-100 w-fit ${
                      uploadingVideo || usedVideoBytes >= maxVideoBytes ? "opacity-50 cursor-not-allowed" : ""
                    }`}
                  >
                    {uploadingVideo ? <Loader2 className="h-4 w-4 animate-spin" /> : <Video className="h-4 w-4" />}
                    {uploadingVideo ? "กำลังอัปโหลด..." : "อัปโหลดคลิปสั้น"}
                    <input
                      type="file"
                      accept="video/mp4,video/webm,video/quicktime"
                      disabled={uploadingVideo || usedVideoBytes >= maxVideoBytes}
                      onChange={handleVideoUpload}
                      className="hidden"
                    />
                  </label>
                ) : (
                  <span className="text-xs text-amber-700 bg-amber-50 px-3 py-1 rounded-lg border border-amber-200">
                    ปิดรับอัปโหลดคลิปตรงชั่วคราว (ใช้แนบลิงก์แทนได้)
                  </span>
                )}
              </div>

              {videoFiles.length > 0 && (
                <div className="grid gap-3 sm:grid-cols-2">
                  {videoFiles.map((vf) => (
                    <div key={vf.id} className="rounded-xl border border-violet-200 bg-violet-50/40 p-3 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-violet-950 truncate">
                          {vf.caption || vf.original_name} ({formatBytes(vf.size_bytes)})
                        </span>
                        <button
                          onClick={() => void handleDeleteMedia(vf.id)}
                          className="rounded p-1 text-slate-400 hover:text-rose-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                      <video controls src={vf.url} className="w-full max-h-48 rounded-lg bg-black" />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Action Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <p className="text-xs text-slate-500">
              บันทึกฉบับร่างไว้ก่อนได้ตลอดเวลา เมื่อกรอกครบทั้ง 4 หัวข้อจึงกด <strong>ยืนยันส่งข้อมูล</strong>
            </p>
            <div className="flex gap-2.5">
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSave("draft")}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                <Save className="h-4 w-4" /> บันทึกฉบับร่าง
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSave("submitted")}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-900 px-5 py-2.5 text-sm font-bold text-white hover:bg-blue-800 disabled:opacity-50"
              >
                <Send className="h-4 w-4" /> {saving ? "กำลังบันทึก..." : "ยืนยันส่งข้อมูล"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Off-screen / Print-only PDF Render Container */}
      {pdfBooklet && (
        <div
          ref={pdfContainerRef}
          className="print-only-container"
          style={{ position: "fixed", left: "-10000px", top: 0, width: "794px", zIndex: -1 }}
        >
          <BookletPdfView booklet={pdfBooklet} qrMap={qrMap} includeCover={pdfBooklet.entries.length > 1} />
        </div>
      )}
    </div>
  );
}
