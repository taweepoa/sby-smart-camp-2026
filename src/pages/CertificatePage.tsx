import { useEffect, useRef, useState } from "react";
import {
  Award,
  CheckCircle2,
  Circle,
  FileDown,
  ImageDown,
  Loader2,
  LogIn,
  ArrowRight,
  ShieldCheck,
  AlertCircle,
  Search,
  Star,
  Clock,
  MessageSquare,
} from "lucide-react";
import { apiFetch } from "../lib/api";
import { useAuth } from "../contexts/AuthContext";
import { buildVerifyUrl, getStarLevelMeta } from "../shared/certificate";
import { PROGRAM_MAP } from "../shared/projectData";
import {
  exportCertificateToPdf,
  exportCertificateToPng,
  formatThaiDate,
  generateQrDataUrl,
} from "../utils/pdfGenerator";
import { CertificateTemplate } from "../components/pdf/CertificateTemplate";
import type { PageRoute } from "../components/Navbar";
import type { CertificateVerifyPayload, StudentCertificatePayload } from "../types/app";

interface CertificatePageProps {
  onNavigate: (page: PageRoute) => void;
  initialVerifyCode?: string;
}

export function CertificatePage({ onNavigate, initialVerifyCode = "" }: CertificatePageProps) {
  const { user, openLoginModal } = useAuth();
  const [data, setData] = useState<StudentCertificatePayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState("");
  const [exporting, setExporting] = useState<"pdf" | "png" | null>(null);

  // Public verification state
  const [verifyInput, setVerifyInput] = useState(initialVerifyCode);
  const [verifyLoading, setVerifyLoading] = useState(false);
  const [verifyResult, setVerifyResult] = useState<CertificateVerifyPayload | null>(null);
  const [verifyError, setVerifyError] = useState<string | null>(null);

  const exportRef = useRef<HTMLDivElement | null>(null);
  const previewWrapRef = useRef<HTMLDivElement | null>(null);
  const [previewScale, setPreviewScale] = useState(0.75);

  const runVerify = async (code: string) => {
    const clean = code.trim();
    if (!clean) return;
    setVerifyLoading(true);
    setVerifyError(null);
    setVerifyResult(null);
    try {
      const res = await apiFetch<CertificateVerifyPayload>(
        `/api/public/certificate/verify?code=${encodeURIComponent(clean)}`
      );
      setVerifyResult(res);
    } catch (e) {
      setVerifyError(e instanceof Error ? e.message : "ไม่พบเกียรติบัตรสำหรับรหัสนี้");
    } finally {
      setVerifyLoading(false);
    }
  };

  useEffect(() => {
    if (initialVerifyCode) {
      setVerifyInput(initialVerifyCode);
      void runVerify(initialVerifyCode);
    }
  }, [initialVerifyCode]);

  useEffect(() => {
    if (!user) {
      setData(null);
      return;
    }
    if (!user.student && !user.isAdmin) {
      setData(null);
      return;
    }
    setLoading(true);
    setError(null);
    apiFetch<StudentCertificatePayload>("/api/student/certificate")
      .then(async (res) => {
        setData(res);
        const activeCert = res.certificate || res.teacherCertificate?.certificate || null;
        if (activeCert) {
          const url = buildVerifyUrl(window.location.origin, activeCert.verify_code);
          const qr = await generateQrDataUrl(url);
          setQrDataUrl(qr);
        }
      })
      .catch((e) => setError(e instanceof Error ? e.message : "โหลดข้อมูลเกียรติบัตรไม่สำเร็จ"))
      .finally(() => setLoading(false));
  }, [user?.email, user?.student?.student_id, user?.isAdmin]);

  // Responsive scale for live preview of 1123x794 certificate
  useEffect(() => {
    const updateScale = () => {
      if (!previewWrapRef.current) return;
      const w = previewWrapRef.current.clientWidth;
      if (w > 0) {
        setPreviewScale(Math.min(1, w / 1123));
      }
    };
    updateScale();
    window.addEventListener("resize", updateScale);
    return () => window.removeEventListener("resize", updateScale);
  }, [data?.eligible, data?.teacherCertificate]);

  const handleDownload = async (mode: "pdf" | "png") => {
    if (!exportRef.current || !data) return;
    const isTeacherCert = Boolean(!data.student && data.teacherCertificate);
    const certObj = isTeacherCert ? data.teacherCertificate?.certificate : data.certificate;
    if (!certObj) return;
    setExporting(mode);
    setError(null);
    try {
      const idSlug = isTeacherCert
        ? (data.teacherCertificate?.teacher.email.split("@")[0] || "teacher")
        : data.student?.student_id || "student";
      const baseName = isTeacherCert
        ? `เกียรติบัตรครู_SBY_Smart_Camp_2026_${idSlug}`
        : `เกียรติบัตร_SBY_Smart_Camp_2026_${idSlug}`;
      if (mode === "pdf") {
        await exportCertificateToPdf(exportRef.current, `${baseName}.pdf`);
      } else {
        await exportCertificateToPng(exportRef.current, `${baseName}.png`);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "สร้างไฟล์เกียรติบัตรไม่สำเร็จ");
    } finally {
      setExporting(null);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 space-y-6">
      {/* Header Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-blue-950 via-indigo-900 to-amber-700 p-6 text-white shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center gap-4">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-white p-1.5 shadow-md">
            <img
              src="/images/school-logo.png"
              alt="ตราโรงเรียนส่วนบุญโญปถัมภ์ ลำพูน"
              className="h-full w-full object-contain"
            />
          </div>
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2">
              <Award className="h-6 w-6 text-amber-300" />
              เกียรติบัตรอิเล็กทรอนิกส์ (E-Certificate)
            </h1>
            <p className="text-sm text-sky-100 mt-1">
              สำหรับนักเรียนจิตอาสา (ที่บันทึกกิจกรรม ประเมินโครงการ และได้รับการตรวจอนุมัติจากครูแล้ว) และครูผู้ร่วมดำเนินการจัดกิจกรรม
            </p>
          </div>
        </div>
      </div>

      {/* Public Certificate Verification Result (if scanning QR or searching) */}
      {(verifyResult || verifyError || verifyLoading) && (
        <div
          className={`rounded-2xl border p-5 shadow-sm ${
            verifyResult
              ? "border-emerald-200 bg-emerald-50"
              : verifyError
              ? "border-rose-200 bg-rose-50"
              : "border-slate-200 bg-white"
          }`}
        >
          {verifyLoading ? (
            <div className="flex items-center gap-2 text-sm text-slate-600">
              <Loader2 className="h-4 w-4 animate-spin" /> กำลังตรวจสอบความถูกต้องของเกียรติบัตร...
            </div>
          ) : verifyResult ? (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <ShieldCheck className="h-7 w-7 text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-bold text-emerald-950">
                    ยืนยันความถูกต้อง: เกียรติบัตรฉบับนี้ออกโดยโรงเรียนส่วนบุญโญปถัมภ์ ลำพูน
                  </p>
                  {verifyResult.recipientType === "teacher" && verifyResult.teacher ? (
                    <>
                      <p className="text-sm text-emerald-900 mt-1">
                        ผู้ได้รับ: <strong>{verifyResult.teacher.display_name || verifyResult.teacher.email}</strong> ·
                        ครูผู้ร่วมดำเนินการจัดกิจกรรม โรงเรียนส่วนบุญโญปถัมภ์ ลำพูน
                      </p>
                      <p className="text-xs text-emerald-900 mt-1">
                        กิจกรรม: ปฏิบัติหน้าที่คณะกรรมการและครูผู้ร่วมดำเนินการจัดกิจกรรมโครงการ{" "}
                        {verifyResult.settings.title} (กิจกรรมพัฒนาผู้เรียนห้องเรียนพิเศษ)
                      </p>
                    </>
                  ) : verifyResult.student ? (
                    <>
                      <p className="text-sm text-emerald-900 mt-1">
                        ผู้ได้รับ:{" "}
                        <strong>
                          {verifyResult.student.prefix}
                          {verifyResult.student.first_name} {verifyResult.student.last_name}
                        </strong>{" "}
                        · นักเรียนชั้น {verifyResult.student.grade}/{verifyResult.student.room} (ห้องเรียนพิเศษ{" "}
                        {PROGRAM_MAP[verifyResult.student.program].name}) โรงเรียนส่วนบุญโญปถัมภ์ ลำพูน
                      </p>
                      <p className="text-xs text-emerald-900 mt-1">
                        กิจกรรม: ปฏิบัติหน้าที่จิตอาสาและจัดกิจกรรมโครงการ {verifyResult.settings.title} ณ{" "}
                        <strong>{verifyResult.student.target_school}</strong> (โรงเรียนเครือข่าย)
                      </p>
                      {getStarLevelMeta(verifyResult.starRating) && (
                        <p className="text-xs font-semibold text-amber-800 mt-1 flex items-center gap-1">
                          <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                          ผลการประเมินการบันทึกกิจกรรม: {getStarLevelMeta(verifyResult.starRating)!.label} (
                          {getStarLevelMeta(verifyResult.starRating)!.stars} ดาว)
                        </p>
                      )}
                    </>
                  ) : null}
                  <p className="text-xs text-emerald-800 mt-0.5">
                    เลขที่เกียรติบัตร {verifyResult.certificate.cert_number} · รหัสตรวจสอบ{" "}
                    {verifyResult.certificate.verify_code} · ออกเมื่อ {formatThaiDate(verifyResult.certificate.issued_at)}
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-3 py-1 text-xs font-bold text-white w-fit">
                <CheckCircle2 className="h-3.5 w-3.5" /> Verified
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-2 text-sm text-rose-800">
              <AlertCircle className="h-5 w-5 shrink-0" />
              <span>{verifyError}</span>
            </div>
          )}
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          <AlertCircle className="h-5 w-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Main Content */}
      {!user ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center shadow-sm space-y-4">
          <img
            src="/images/school-logo.png"
            alt="ตราโรงเรียนส่วนบุญโญปถัมภ์ ลำพูน"
            className="mx-auto h-20 w-auto object-contain"
          />
          <h2 className="text-xl font-bold text-blue-950">เข้าสู่ระบบเพื่อรับเกียรติบัตรของคุณ</h2>
          <p className="text-sm text-slate-600 max-w-lg mx-auto">
            เข้าสู่ระบบด้วยบัญชี Google โรงเรียน (<strong>@sby.ac.th</strong>) ระบบจะตรวจสอบสถานะการส่งบันทึกกิจกรรมและการทำแบบประเมินโครงการให้อัตโนมัติ
          </p>
          <button
            onClick={openLoginModal}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-900 px-6 py-3 text-sm font-semibold text-white hover:bg-blue-800 transition"
          >
            <LogIn className="h-4 w-4" /> เข้าสู่ระบบ @sby.ac.th
          </button>
        </div>
      ) : !user.student && !user.isAdmin ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-8 text-center space-y-2">
          <h2 className="text-lg font-bold text-amber-900">บัญชีนี้ยังไม่ได้ผูกกับทะเบียนนักเรียนหรือรายชื่อครูผู้ร่วมจัดกิจกรรม</h2>
          <p className="text-sm text-amber-800">กรุณาติดต่อครูผู้ดูแลระบบเพื่อเพิ่มชื่อเข้าสู่ระบบครับ</p>
        </div>
      ) : loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
          <Loader2 className="mx-auto h-6 w-6 animate-spin text-blue-800 mb-2" />
          กำลังตรวจสอบสิทธิ์การรับเกียรติบัตร...
        </div>
      ) : !user.student && data?.teacherCertificate ? (
        /* Teacher / Organizing Committee Certificate View */
        <div className="rounded-2xl border border-amber-200 bg-white p-6 shadow-sm space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-100 px-3 py-1 text-xs font-bold text-indigo-800">
                <Award className="h-3.5 w-3.5" /> เกียรติบัตรครูผู้ร่วมดำเนินการจัดกิจกรรม
              </span>
              <p className="text-xs text-slate-500 mt-1.5">
                เลขที่เกียรติบัตร:{" "}
                <strong className="text-blue-950">{data.teacherCertificate.certificate.cert_number}</strong> · รหัสตรวจสอบ:{" "}
                <code className="rounded bg-slate-100 px-1.5 py-0.5 text-blue-900">
                  {data.teacherCertificate.certificate.verify_code}
                </code>
              </p>
              <p className="text-xs text-slate-500 mt-1">
                ต้องการดาวน์โหลดเกียรติบัตรครูทุกคนในระบบพร้อมกัน? ไปที่{" "}
                <button onClick={() => onNavigate("admin")} className="font-bold text-blue-800 underline">
                  ผู้ดูแลระบบ &rarr; ตั้งค่าระบบ
                </button>
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                disabled={Boolean(exporting)}
                onClick={() => void handleDownload("pdf")}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-900 to-indigo-800 px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:from-blue-800 hover:to-indigo-700 disabled:opacity-50 transition"
              >
                {exporting === "pdf" ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileDown className="h-4 w-4" />}
                ดาวน์โหลดเกียรติบัตร (PDF A4)
              </button>
              <button
                disabled={Boolean(exporting)}
                onClick={() => void handleDownload("png")}
                className="inline-flex items-center gap-2 rounded-xl border border-amber-400 bg-amber-50 px-4 py-2.5 text-sm font-bold text-amber-900 hover:bg-amber-100 disabled:opacity-50 transition"
              >
                {exporting === "png" ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImageDown className="h-4 w-4" />}
                ดาวน์โหลดภาพ (PNG)
              </button>
            </div>
          </div>

          <div ref={previewWrapRef} className="w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-100 p-3 flex justify-center">
            <div
              style={{
                width: `${Math.round(1123 * previewScale)}px`,
                height: `${Math.round(794 * previewScale)}px`,
                position: "relative",
                overflow: "hidden",
                boxShadow: "0 12px 32px rgba(15, 23, 42, 0.14)",
                borderRadius: "4px",
              }}
            >
              <div
                style={{
                  transform: `scale(${previewScale})`,
                  transformOrigin: "top left",
                  width: "1123px",
                  height: "794px",
                }}
              >
                <CertificateTemplate
                  teacher={data.teacherCertificate.teacher}
                  certificate={data.teacherCertificate.certificate}
                  settings={data.settings}
                  qrDataUrl={qrDataUrl}
                />
              </div>
            </div>
          </div>

          <div
            ref={exportRef}
            className="print-only-container"
            aria-hidden="true"
            style={{
              position: "fixed",
              left: "-10000px",
              top: 0,
              width: "1123px",
              height: "794px",
              overflow: "hidden",
              pointerEvents: "none",
              zIndex: -1,
            }}
          >
            <CertificateTemplate
              teacher={data.teacherCertificate.teacher}
              certificate={data.teacherCertificate.certificate}
              settings={data.settings}
              qrDataUrl={qrDataUrl}
            />
          </div>
        </div>
      ) : data ? (
        <div className="space-y-6">
          {/* 3-Step Eligibility Checklist */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
            <h2 className="text-base font-bold text-blue-950">ขั้นตอนการรับเกียรติบัตร (ครบทั้ง 3 ขั้นตอน)</h2>
            <div className="grid gap-4 md:grid-cols-3">
              {/* Step 1: Activity Record */}
              <div
                className={`rounded-xl border p-4 flex flex-col justify-between gap-3 ${
                  data.hasSubmittedRecord
                    ? "border-emerald-200 bg-emerald-50/70"
                    : "border-amber-200 bg-amber-50/70"
                }`}
              >
                <div className="flex items-start gap-2.5">
                  {data.hasSubmittedRecord ? (
                    <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
                  ) : (
                    <Circle className="h-5 w-5 text-amber-500 shrink-0 mt-0.5" />
                  )}
                  <div>
                    <p className="text-sm font-bold text-slate-900">1. ส่งบันทึกกิจกรรม</p>
                    <p className="text-xs text-slate-600 mt-0.5">
                      {data.hasSubmittedRecord
                        ? "ส่งบันทึกข้อมูลกิจกรรมเรียบร้อยแล้ว"
                        : data.teacherComment
                        ? "ครูส่งกลับให้แก้ไขเพิ่มเติม กรุณาแก้ไขและกดส่งใหม่อีกครั้ง"
                        : "กรุณากรอกข้อมูลและกด “ยืนยันส่งบันทึกกิจกรรม”"}
                    </p>
                  </div>
                </div>
                {!data.hasSubmittedRecord && (
                  <button
                    onClick={() => onNavigate("record")}
                    className="w-fit inline-flex items-center gap-1 rounded-lg bg-blue-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800"
                  >
                    {data.teacherComment ? "ไปแก้ไขบันทึก" : "ไปบันทึกกิจกรรม"} <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              {/* Step 2: Evaluation */}
              <div
                className={`rounded-xl border p-4 flex flex-col justify-between gap-3 ${
                  data.hasEvaluated
                    ? "border-emerald-200 bg-emerald-50/70"
                    : "border-amber-200 bg-amber-50/70"
                }`}
              >
                <div className="flex items-start gap-2.5">
                  {data.hasEvaluated ? (
                    <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
                  ) : (
                    <Circle className="h-5 w-5 text-amber-500 shrink-0 mt-0.5" />
                  )}
                  <div>
                    <p className="text-sm font-bold text-slate-900">2. ทำแบบประเมินโครงการ</p>
                    <p className="text-xs text-slate-600 mt-0.5">
                      {data.hasEvaluated
                        ? "ส่งแบบประเมินโครงการครบ 15 ข้อแล้ว"
                        : "กรุณาร่วมทำแบบประเมินผลโครงการให้ครบทั้ง 15 ข้อ"}
                    </p>
                  </div>
                </div>
                {!data.hasEvaluated && (
                  <button
                    onClick={() => onNavigate("evaluate")}
                    className="w-fit inline-flex items-center gap-1 rounded-lg bg-sky-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-800"
                  >
                    ไปทำแบบประเมิน <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              {/* Step 3: Teacher Review & Approval */}
              <div
                className={`rounded-xl border p-4 flex flex-col justify-between gap-2 ${
                  data.isApproved
                    ? "border-emerald-200 bg-emerald-50/70"
                    : data.hasSubmittedRecord
                    ? "border-sky-200 bg-sky-50/70"
                    : "border-slate-200 bg-slate-50"
                }`}
              >
                <div className="flex items-start gap-2.5">
                  {data.isApproved ? (
                    <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
                  ) : data.hasSubmittedRecord ? (
                    <Clock className="h-5 w-5 text-sky-600 shrink-0 mt-0.5" />
                  ) : (
                    <Circle className="h-5 w-5 text-slate-400 shrink-0 mt-0.5" />
                  )}
                  <div>
                    <p className="text-sm font-bold text-slate-900">3. ครูตรวจอนุมัติผ่าน</p>
                    {data.isApproved ? (
                      <div className="mt-0.5 space-y-1">
                        <p className="text-xs text-emerald-800 font-medium">อนุมัติผ่านเรียบร้อยแล้ว</p>
                        {getStarLevelMeta(data.starRating) && (
                          <div className="inline-flex items-center gap-1 rounded-full bg-amber-100 border border-amber-300 px-2 py-0.5 text-[11px] font-bold text-amber-900">
                            <Star className="h-3 w-3 fill-amber-500 text-amber-600" />
                            {getStarLevelMeta(data.starRating)!.stars} ดาว · {getStarLevelMeta(data.starRating)!.label}
                          </div>
                        )}
                      </div>
                    ) : data.hasSubmittedRecord ? (
                      <p className="text-xs text-sky-800 mt-0.5">
                        รอครูตรวจสอบข้อมูลกิจกรรมและกดอนุมัติ (เมื่ออนุมัติแล้วระบบจะออกเลขที่เกียรติบัตรให้ทันที)
                      </p>
                    ) : (
                      <p className="text-xs text-slate-500 mt-0.5">
                        {data.teacherComment
                          ? "ครูส่งกลับให้ปรับปรุงข้อมูลก่อนอนุมัติ"
                          : "รอส่งบันทึกกิจกรรมเพื่อให้ครูตรวจสอบ"}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {data.teacherComment && (
              <div
                className={`rounded-xl border p-4 flex items-start gap-3 ${
                  data.isApproved
                    ? "border-emerald-200 bg-emerald-50/70"
                    : "border-amber-300 bg-amber-50"
                }`}
              >
                <MessageSquare
                  className={`h-5 w-5 shrink-0 mt-0.5 ${data.isApproved ? "text-emerald-700" : "text-amber-700"}`}
                />
                <div className="text-sm">
                  <p className={`text-xs font-bold ${data.isApproved ? "text-emerald-900" : "text-amber-900"}`}>
                    {data.isApproved ? "ความเห็น/คำชื่นชมจากครูผู้ตรวจ" : "ข้อเสนอแนะจากครูผู้ตรวจ (กรุณาปรับปรุงแก้ไข)"}
                    {data.reviewedBy ? ` (${data.reviewedBy})` : ""}
                  </p>
                  <p className="text-slate-800 mt-1 whitespace-pre-wrap">{data.teacherComment}</p>
                </div>
              </div>
            )}

            {!data.certificateEnabled && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
                ขณะนี้ผู้ดูแลระบบปิดการดาวน์โหลดเกียรติบัตรชั่วคราว กรุณาติดต่อครูผู้ประสานงานโครงการ
              </div>
            )}
          </div>

          {/* Eligible: Certificate Preview & Download */}
          {data.eligible && data.student && data.certificate && (
            <div className="rounded-2xl border border-amber-200 bg-white p-6 shadow-sm space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800">
                      <CheckCircle2 className="h-3.5 w-3.5" /> ครูอนุมัติผ่านครบทุกขั้นตอน — พร้อมดาวน์โหลดเกียรติบัตร
                    </span>
                    {getStarLevelMeta(data.starRating) && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 border border-amber-300 px-2.5 py-1 text-xs font-bold text-amber-900">
                        <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-600" />
                        {getStarLevelMeta(data.starRating)!.label} ({getStarLevelMeta(data.starRating)!.stars} ดาว)
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 mt-1.5">
                    เลขที่เกียรติบัตร: <strong className="text-blue-950">{data.certificate.cert_number}</strong> · รหัสตรวจสอบ:{" "}
                    <code className="rounded bg-slate-100 px-1.5 py-0.5 text-blue-900">{data.certificate.verify_code}</code>
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    disabled={Boolean(exporting)}
                    onClick={() => void handleDownload("pdf")}
                    className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-900 to-indigo-800 px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:from-blue-800 hover:to-indigo-700 disabled:opacity-50 transition"
                  >
                    {exporting === "pdf" ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <FileDown className="h-4 w-4" />
                    )}
                    ดาวน์โหลดเกียรติบัตร (PDF A4)
                  </button>
                  <button
                    disabled={Boolean(exporting)}
                    onClick={() => void handleDownload("png")}
                    className="inline-flex items-center gap-2 rounded-xl border border-amber-400 bg-amber-50 px-4 py-2.5 text-sm font-bold text-amber-900 hover:bg-amber-100 disabled:opacity-50 transition"
                  >
                    {exporting === "png" ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <ImageDown className="h-4 w-4" />
                    )}
                    ดาวน์โหลดภาพ (PNG)
                  </button>
                </div>
              </div>

              {/* Scaled Live Preview */}
              <div ref={previewWrapRef} className="w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-100 p-3 flex justify-center">
                <div
                  style={{
                    width: `${Math.round(1123 * previewScale)}px`,
                    height: `${Math.round(794 * previewScale)}px`,
                    position: "relative",
                    overflow: "hidden",
                    boxShadow: "0 12px 32px rgba(15, 23, 42, 0.14)",
                    borderRadius: "4px",
                  }}
                >
                  <div
                    style={{
                      transform: `scale(${previewScale})`,
                      transformOrigin: "top left",
                      width: "1123px",
                      height: "794px",
                    }}
                  >
                    <CertificateTemplate
                      student={data.student}
                      certificate={data.certificate}
                      starRating={data.starRating}
                      settings={data.settings}
                      qrDataUrl={qrDataUrl}
                    />
                  </div>
                </div>
              </div>

              {/* Full-resolution off-screen node for crisp PDF / PNG capture (hidden from viewport) */}
              <div
                ref={exportRef}
                className="print-only-container"
                aria-hidden="true"
                style={{
                  position: "fixed",
                  left: "-10000px",
                  top: 0,
                  width: "1123px",
                  height: "794px",
                  overflow: "hidden",
                  pointerEvents: "none",
                  zIndex: -1,
                }}
              >
                <CertificateTemplate
                  student={data.student}
                  certificate={data.certificate}
                  starRating={data.starRating}
                  settings={data.settings}
                  qrDataUrl={qrDataUrl}
                />
              </div>
            </div>
          )}
        </div>
      ) : null}

      {/* Public Certificate Verification Box */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void runVerify(verifyInput);
          }}
          className="flex flex-col sm:flex-row sm:items-center gap-3"
        >
          <div className="flex items-center gap-2 text-sm font-semibold text-blue-950 shrink-0">
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
            ตรวจสอบความถูกต้องเกียรติบัตร:
          </div>
          <div className="relative flex-1">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              value={verifyInput}
              onChange={(e) => setVerifyInput(e.target.value)}
              placeholder="กรอกรหัสตรวจสอบ เช่น SBY-2569-0001"
              className="w-full rounded-xl border border-slate-300 pl-9 pr-3 py-2 text-sm font-mono uppercase focus:border-blue-500 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={verifyLoading || !verifyInput.trim()}
            className="rounded-xl bg-slate-800 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-900 disabled:opacity-50"
          >
            ตรวจสอบ
          </button>
        </form>
      </div>
    </div>
  );
}
