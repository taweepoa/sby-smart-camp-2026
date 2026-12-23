import { useEffect, useState } from "react";
import {
  Calendar,
  Clock,
  MapPin,
  Users,
  FileText,
  Download,
  Eye,
  CheckCircle2,
  FlaskConical,
  Wrench,
  Puzzle,
  ShieldAlert,
  ArrowRight,
  Award,
  Sparkles,
  FileImage,
  FileArchive,
  Link as LinkIcon,
  ExternalLink,
} from "lucide-react";
import {
  ACTIVITY_BASES,
  ACTIVITY_PHOTO_GALLERY_URL,
  FULL_DAY_SCHEDULE,
  PROJECT_KPIS,
  PROJECT_OBJECTIVES,
  ROTATION_SCHEDULE,
  TARGET_SCHOOLS,
} from "../shared/projectData";
import { formatBytes } from "../shared/stats";
import { apiFetch } from "../lib/api";
import type { ProjectDocument, ProjectSettings } from "../types/app";
import type { PageRoute } from "../components/Navbar";
import { DocumentPreviewModal } from "../components/DocumentPreviewModal";

interface HomePageProps {
  onNavigate: (page: PageRoute) => void;
}

export function HomePage({ onNavigate }: HomePageProps) {
  const [settings, setSettings] = useState<ProjectSettings | null>(null);
  const [documents, setDocuments] = useState<ProjectDocument[]>([]);
  const [summary, setSummary] = useState({
    totalStudents: 0,
    completedStudents: 0,
    evaluatedStudents: 0,
    avgSatisfaction: 0,
  });
  const [activeBase, setActiveBase] = useState(0);
  const [previewDoc, setPreviewDoc] = useState<ProjectDocument | null>(null);
  const [docCategoryFilter, setDocCategoryFilter] = useState("all");

  useEffect(() => {
    void apiFetch<{
      settings: ProjectSettings | null;
      documents: ProjectDocument[];
      summary: { totalStudents: number; completedStudents: number; evaluatedStudents: number; avgSatisfaction: number };
    }>("/api/public/overview")
      .then((res) => {
        setSettings(res.settings);
        setDocuments(res.documents);
        setSummary(res.summary);
      })
      .catch(() => {});
  }, []);

  const currentBase = ACTIVITY_BASES[activeBase];
  const baseIcons = [FlaskConical, Wrench, Puzzle];
  const baseGradients = [
    "from-violet-700 to-purple-600",
    "from-sky-700 to-cyan-600",
    "from-emerald-700 to-teal-600",
  ];

  const categories = ["all", ...Array.from(new Set(documents.map((d) => d.category)))];
  const filteredDocs =
    docCategoryFilter === "all" ? documents : documents.filter((d) => d.category === docCategoryFilter);

  const getDocIcon = (type: string) => {
    if (type === "pdf") return <FileText className="h-5 w-5 text-rose-600" />;
    if (type === "docx") return <FileArchive className="h-5 w-5 text-blue-700" />;
    if (type === "image") return <FileImage className="h-5 w-5 text-amber-600" />;
    return <LinkIcon className="h-5 w-5 text-teal-600" />;
  };

  return (
    <div className="space-y-12 pb-16">
      {/* Hero Banner */}
      <section className="relative overflow-hidden bg-gradient-to-br from-blue-950 via-indigo-900 to-sky-800 text-white">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(251,191,36,0.18),transparent_40%),radial-gradient(circle_at_bottom_left,rgba(56,189,248,0.2),transparent_45%)]" />
        <div className="relative mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:px-6 lg:grid-cols-12 lg:items-center lg:px-8 lg:py-16">
          <div className="lg:col-span-7 space-y-5">
            <div className="flex items-center gap-3.5">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-white p-1.5 shadow-lg ring-2 ring-amber-300/60">
                <img
                  src="/images/school-logo.png"
                  alt="ตราโรงเรียนส่วนบุญโญปถัมภ์ ลำพูน"
                  className="h-full w-full object-contain"
                />
              </div>
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3.5 py-1 text-xs font-medium text-amber-200 backdrop-blur">
                  <Sparkles className="h-3.5 w-3.5" />
                  โรงเรียนส่วนบุญโญปถัมภ์ ลำพูน
                </div>
                <p className="text-xs text-sky-200 font-medium pl-1">กลุ่มงานห้องเรียนพิเศษและโครงการพิเศษ ฝ่ายบริหารวิชาการ</p>
              </div>
            </div>
            <h1 className="text-3xl font-bold leading-tight tracking-tight sm:text-5xl">
              {settings?.title || "SBY Smart Camp 2026"}
              <span className="block text-amber-300 text-2xl sm:text-3xl font-semibold mt-1.5">
                ปันสุข สนุกคิด พิชิตการเรียนรู้
              </span>
            </h1>
            <p className="text-base text-sky-100 leading-relaxed max-w-2xl">
              ศูนย์ข้อมูลโครงการกิจกรรมวิชาการ กิจกรรมพัฒนาผู้เรียน บูรณาการจิตอาสา ม.ปลาย 3 ห้องเรียนพิเศษ ได้แก่{" "}
              <strong className="text-white">SMTE, STEM และ Gifted Math</strong> (9 ห้องเรียน ประมาณ 306 คน) ร่วมแบ่งปันความรู้แก่โรงเรียนเครือข่าย 4 แห่ง
            </p>

            <div className="flex flex-wrap gap-3 text-xs sm:text-sm text-sky-100">
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-3 py-1.5 backdrop-blur">
                <Calendar className="h-4 w-4 text-amber-300" />
                {settings?.event_date || "วันศุกร์ที่ 11 ธันวาคม พ.ศ. 2569"}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-3 py-1.5 backdrop-blur">
                <Clock className="h-4 w-4 text-amber-300" />
                09.00–16.00 น. (จัดกิจกรรม 13.00–15.00 น.)
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-3 py-1.5 backdrop-blur">
                <MapPin className="h-4 w-4 text-amber-300" />
                4 โรงเรียนเครือข่าย จ.ลำพูน
              </span>
            </div>

            <div className="flex flex-wrap gap-3 pt-2">
              <button
                onClick={() => onNavigate("record")}
                className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-5 py-3 text-sm font-bold text-blue-950 shadow-lg hover:bg-amber-300 transition"
              >
                บันทึกกิจกรรมและออก PDF
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                onClick={() => onNavigate("evaluate")}
                className="inline-flex items-center gap-2 rounded-xl border border-white/30 bg-white/10 px-5 py-3 text-sm font-semibold text-white hover:bg-white/20 backdrop-blur transition"
              >
                ทำแบบประเมินโครงการ
              </button>
              <button
                onClick={() => onNavigate("certificate")}
                className="inline-flex items-center gap-2 rounded-xl border border-amber-300/50 bg-amber-400/15 px-4 py-3 text-sm font-semibold text-amber-200 hover:bg-amber-400/25 backdrop-blur transition"
              >
                <Award className="h-4 w-4 text-amber-300" />
                รับเกียรติบัตร
              </button>
              <button
                onClick={() => onNavigate("dashboard")}
                className="inline-flex items-center gap-2 rounded-xl border border-white/20 px-4 py-3 text-sm font-medium text-sky-100 hover:bg-white/10 transition"
              >
                ดูแดชบอร์ดสรุปผล
              </button>
            </div>

            {/* Live Compact Metrics */}
            <div className="grid grid-cols-3 gap-3 pt-4 max-w-lg">
              <div className="rounded-xl bg-white/10 p-3 backdrop-blur border border-white/10">
                <p className="text-xl sm:text-2xl font-bold text-white">{summary.totalStudents || 306}</p>
                <p className="text-[11px] text-sky-200">{summary.totalStudents ? "นักเรียนในระบบ" : "เป้าหมายจิตอาสา"}</p>
              </div>
              <div className="rounded-xl bg-white/10 p-3 backdrop-blur border border-white/10">
                <p className="text-xl sm:text-2xl font-bold text-amber-300">{summary.completedStudents}</p>
                <p className="text-[11px] text-sky-200">ส่งบันทึกแล้ว</p>
              </div>
              <div className="rounded-xl bg-white/10 p-3 backdrop-blur border border-white/10">
                <p className="text-xl sm:text-2xl font-bold text-emerald-300">
                  {summary.avgSatisfaction > 0 ? summary.avgSatisfaction.toFixed(2) : "—"}
                </p>
                <p className="text-[11px] text-sky-200">คะแนนประเมิน / 5</p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 flex justify-center">
            <button
              onClick={() => {
                const poster = documents.find((d) => d.id === "doc-poster");
                if (poster) setPreviewDoc(poster);
              }}
              className="group rounded-2xl bg-white p-2.5 shadow-2xl ring-1 ring-white/20 hover:scale-[1.01] transition flex flex-col items-center gap-2"
            >
              <img
                src="/documents/sby_smart_camp_poster.jpg"
                alt="โปสเตอร์ SBY Smart Camp 2026"
                className="max-h-[420px] w-auto rounded-xl object-contain"
              />
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-900 group-hover:text-sky-700 pb-0.5">
                <Eye className="h-3.5 w-3.5" /> คลิกเพื่อขยายโปสเตอร์ฉบับเต็ม
              </span>
            </button>
          </div>
        </div>
      </section>

      {/* Objectives & KPIs */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-xl font-bold text-blue-950 mb-4 flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-emerald-600" />
              วัตถุประสงค์ของโครงการ
            </h2>
            <ul className="space-y-2.5">
              {PROJECT_OBJECTIVES.map((obj, idx) => (
                <li key={idx} className="flex items-start gap-3 text-sm text-slate-700 leading-relaxed">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-blue-100 text-xs font-bold text-blue-900">
                    {idx + 1}
                  </span>
                  <span>{obj}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-xl font-bold text-blue-950 mb-4 flex items-center gap-2">
              <Award className="h-5 w-5 text-amber-500" />
              ตัวชี้วัดความสำเร็จ
            </h2>
            <div className="space-y-2.5">
              {PROJECT_KPIS.map((k, idx) => (
                <div key={idx} className="rounded-xl bg-slate-50 border border-slate-100 p-3 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium text-slate-800">{k.metric}</p>
                    <p className="text-[11px] text-slate-500">เครื่องมือ: {k.tool}</p>
                  </div>
                  <span className="shrink-0 rounded-lg bg-emerald-100 px-2.5 py-1 text-xs font-bold text-emerald-800">
                    {k.target}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 3 Activity Bases Interactive Tabs */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-sky-700">Activity Format</span>
            <h2 className="text-2xl font-bold text-blue-950 mt-0.5">รูปแบบกิจกรรมเวียนฐาน 3 ฐาน &amp; Smart Passport</h2>
            <p className="text-sm text-slate-600">
              แบ่งนักเรียนประถมเป็น 3 กลุ่ม (A/B/C) หมุนเวียนครบ 3 ฐาน ฐานละ 25 นาที (เปลี่ยนฐาน 5 นาที) — หากสถานที่แยกไม่ได้จะจัดรวมเรียงลำดับฐานละ 30 นาที
            </p>
          </div>
          <div className="flex gap-2 bg-slate-100 p-1 rounded-xl shrink-0">
            {ACTIVITY_BASES.map((b, i) => {
              const Icon = baseIcons[i];
              return (
                <button
                  key={b.program}
                  onClick={() => setActiveBase(i)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs sm:text-sm font-semibold transition ${
                    activeBase === i
                      ? "bg-white text-blue-950 shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {b.program === "GM" ? "Gifted Math" : b.program}
                </button>
              );
            })}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
          <div className={`bg-gradient-to-r ${baseGradients[activeBase]} p-6 text-white`}>
            <h3 className="text-xl sm:text-2xl font-bold">{currentBase.title}</h3>
            <p className="text-sm text-white/90 mt-1">{currentBase.subtitle}</p>
            <p className="text-xs text-amber-200 mt-2">
              <strong>สาระและทักษะ:</strong> {currentBase.skills}
            </p>
          </div>
          <div className="grid gap-6 p-6 lg:grid-cols-12">
            <div className="lg:col-span-7 space-y-5">
              <div>
                <h4 className="text-sm font-bold text-slate-900 mb-1.5">ภารกิจหลัก</h4>
                <p className="text-sm text-slate-700 leading-relaxed">{currentBase.mission}</p>
              </div>
              <div>
                <h4 className="text-sm font-bold text-slate-900 mb-2">ลำดับเวลาดำเนินกิจกรรม (25 นาที/รอบ)</h4>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {currentBase.timeline25.map((t, i) => (
                    <div key={i} className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-center">
                      <p className="text-lg font-bold text-blue-900">{t.minutes} นาที</p>
                      <p className="text-xs text-slate-600 mt-0.5">{t.step}</p>
                    </div>
                  ))}
                </div>
              </div>
              <div>
                <h4 className="text-sm font-bold text-slate-900 mb-1.5">คำถามชวนคิด</h4>
                <ul className="list-disc pl-5 text-sm text-slate-700 space-y-1">
                  {currentBase.questions.map((q, i) => (
                    <li key={i}>{q}</li>
                  ))}
                </ul>
              </div>
              <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs sm:text-sm text-amber-900">
                <ShieldAlert className="h-5 w-5 shrink-0 text-amber-600 mt-0.5" />
                <div>
                  <strong>ความปลอดภัยและข้อแนะนำ:</strong> {currentBase.safety}
                </div>
              </div>
            </div>

            <div className="lg:col-span-5 space-y-5">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <h4 className="text-sm font-bold text-slate-900 mb-2">อุปกรณ์สำคัญประจำฐาน</h4>
                <ul className="space-y-1.5 text-sm text-slate-700">
                  {currentBase.equipment.map((eq, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-sky-600 shrink-0" />
                      {eq}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-4">
                <h4 className="text-sm font-bold text-blue-950 mb-2">เกณฑ์คะแนน Smart Passport (รวม 10 คะแนน)</h4>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-slate-700">ความสำเร็จ / ความรู้ / การแก้โจทย์</span>
                    <span className="font-bold text-blue-900">{currentBase.passportScores.knowledge} คะแนน</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-700">การทำงานเป็นทีม</span>
                    <span className="font-bold text-blue-900">{currentBase.passportScores.teamwork} คะแนน</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-700">การอธิบายวิธีคิด / ผล</span>
                    <span className="font-bold text-blue-900">{currentBase.passportScores.explanation} คะแนน</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Rotation Table */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm overflow-x-auto">
          <h3 className="text-sm font-bold text-blue-950 mb-3">ตารางหมุนเวียนฐาน (กลุ่ม A / B / C)</h3>
          <table className="w-full min-w-[540px] text-sm border-collapse">
            <thead>
              <tr className="bg-slate-100 text-slate-700">
                <th className="rounded-tl-lg px-4 py-2.5 text-left font-semibold">รอบ / เวลา</th>
                <th className="px-4 py-2.5 font-semibold">กลุ่ม A</th>
                <th className="px-4 py-2.5 font-semibold">กลุ่ม B</th>
                <th className="rounded-tr-lg px-4 py-2.5 font-semibold">กลุ่ม C</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-center">
              {ROTATION_SCHEDULE.map((row) => (
                <tr key={row.round} className="hover:bg-slate-50">
                  <td className="px-4 py-2.5 text-left font-medium text-slate-900">
                    {row.round} <span className="text-xs text-slate-500 ml-1">({row.time})</span>
                  </td>
                  <td className="px-4 py-2.5">{row.groupA}</td>
                  <td className="px-4 py-2.5">{row.groupB}</td>
                  <td className="px-4 py-2.5">{row.groupC}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 4 Target Network Schools */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-sky-700">Network Schools</span>
            <h2 className="text-2xl font-bold text-blue-950 mt-0.5">โรงเรียนเครือข่ายที่เข้าร่วมกิจกรรม 4 แห่ง</h2>
          </div>
          <a
            href={ACTIVITY_PHOTO_GALLERY_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl bg-sky-700 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-sky-800 transition w-fit"
          >
            <FileImage className="h-4 w-4" />
            คลังภาพกิจกรรมรวม 4 โรงเรียน (Google Drive)
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {TARGET_SCHOOLS.map((school, idx) => (
            <div key={school.id} className="flex flex-col rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden hover:shadow-md transition">
              <div className={`bg-gradient-to-r ${school.accent} px-4 py-3 text-white`}>
                <span className="text-[11px] font-medium text-white/80">จุดปฏิบัติงานที่ {idx + 1}</span>
                <h3 className="text-base font-bold leading-snug mt-0.5">{school.name}</h3>
              </div>
              <div className="flex-1 p-4 space-y-2 text-xs text-slate-600">
                <p className="flex items-center gap-1.5">
                  <Users className="h-3.5 w-3.5 text-slate-400" />
                  นักเรียนเจ้าภาพ: <strong className="text-slate-800">{school.targetStudents}</strong>
                </p>
                <p className="flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5 text-slate-400" />
                  คณะทำงานจิตอาสา: <strong className="text-slate-800">{school.volunteerTeam}</strong>
                </p>
              </div>
              <div className="border-t border-slate-100 p-3 space-y-2 bg-slate-50/70">
                <a
                  href={school.photoGalleryUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-sky-200 bg-sky-50 py-1.5 text-xs font-semibold text-sky-900 hover:bg-sky-100 transition"
                >
                  <FileImage className="h-3.5 w-3.5 text-sky-700" /> คลังภาพกิจกรรม (Google Drive)
                  <ExternalLink className="h-3 w-3" />
                </a>
                <div className="flex gap-2">
                  <button
                    onClick={() => {
                      const match = documents.find((d) => d.file_url === school.letterUrl);
                      setPreviewDoc(
                        match || {
                          id: school.id,
                          title: `หนังสือขออนุเคราะห์ฯ ${school.name}`,
                          category: "หนังสือขออนุเคราะห์จัดกิจกรรม",
                          description: "",
                          file_url: school.letterUrl,
                          download_name: `ขออนุเคราะห์จัดกิจกรรม_${school.shortName}.pdf`,
                          r2_key: null,
                          file_type: "pdf",
                          size_bytes: 0,
                          sort_order: idx,
                          is_visible: 1,
                          created_at: "",
                        }
                      );
                    }}
                    className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg border border-slate-300 bg-white py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                  >
                    <Eye className="h-3.5 w-3.5" /> ดูหนังสือ
                  </button>
                  <a
                    href={school.letterUrl}
                    download={`ขออนุเคราะห์จัดกิจกรรม_${school.shortName}.pdf`}
                    className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-blue-900 py-1.5 text-xs font-medium text-white hover:bg-blue-800"
                  >
                    <Download className="h-3.5 w-3.5" /> PDF
                  </a>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Schedule Timeline */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-6 lg:grid-cols-12 items-start">
          <div className="lg:col-span-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-xl font-bold text-blue-950 mb-4 flex items-center gap-2">
              <Clock className="h-5 w-5 text-sky-600" />
              กำหนดการวันจัดกิจกรรม (11 ธันวาคม 2569)
            </h2>
            <div className="space-y-3">
              {FULL_DAY_SCHEDULE.map((item, idx) => (
                <div key={idx} className="flex flex-col sm:flex-row sm:items-start gap-2 sm:gap-4 rounded-xl border border-slate-100 bg-slate-50/70 p-3">
                  <span className="shrink-0 rounded-lg bg-blue-900 px-2.5 py-1 text-xs font-semibold text-white w-fit">
                    {item.time}
                  </span>
                  <div className="flex-1">
                    <p className="text-sm font-medium text-slate-900">{item.activity}</p>
                    <p className="text-[11px] text-slate-500 mt-0.5">ผู้รับผิดชอบ: {item.owner}</p>
                  </div>
                </div>
              ))}
            </div>
            <p className="mt-4 text-xs text-slate-500">
              หมายเหตุ: การแต่งกาย — เสื้อห้องเรียนพิเศษปีล่าสุด กางเกง/กระโปรงนักเรียน และรองเท้านักเรียน
            </p>
          </div>
          <div className="lg:col-span-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <h3 className="text-sm font-bold text-blue-950 mb-3">ภาพกำหนดการอย่างเป็นทางการ</h3>
            <button
              onClick={() => {
                const sched = documents.find((d) => d.id === "doc-schedule");
                if (sched) setPreviewDoc(sched);
              }}
              className="w-full overflow-hidden rounded-xl border border-slate-200 hover:opacity-95 transition"
            >
              <img
                src="/documents/sby_smart_camp_schedule.jpg"
                alt="กำหนดการ SBY Smart Camp 2026"
                className="w-full object-contain"
              />
            </button>
          </div>
        </div>
      </section>

      {/* Document Hub */}
      <section id="documents" className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-sky-700">Document Center</span>
            <h2 className="text-2xl font-bold text-blue-950 mt-0.5">คลังเอกสารโครงการและหนังสือราชการ</h2>
            <p className="text-sm text-slate-600">เปิดอ่านตัวอย่างเอกสารหรือดาวน์โหลดไฟล์ต้นฉบับไปใช้งานได้ทันที</p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => setDocCategoryFilter(cat)}
                className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${
                  docCategoryFilter === cat
                    ? "bg-blue-900 text-white"
                    : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-100"
                }`}
              >
                {cat === "all" ? "ทั้งหมด" : cat}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredDocs.map((doc) => (
            <div key={doc.id} className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm hover:shadow-md transition">
              <div className="flex items-start gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-100">
                  {getDocIcon(doc.file_type)}
                </div>
                <div className="min-w-0 flex-1">
                  <span className="inline-block rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600 mb-1">
                    {doc.category}
                  </span>
                  <h3 className="text-sm font-bold text-slate-900 leading-snug">{doc.title}</h3>
                </div>
              </div>
              <p className="mt-2.5 flex-1 text-xs text-slate-600 leading-relaxed">{doc.description || "เอกสารประกอบโครงการ"}</p>
              <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
                <span className="text-[11px] font-medium uppercase text-slate-400">
                  {doc.file_type} {doc.size_bytes > 0 ? `· ${formatBytes(doc.size_bytes)}` : ""}
                </span>
                <div className="flex gap-1.5">
                  {(doc.file_type === "pdf" || doc.file_type === "image") && (
                    <button
                      onClick={() => setPreviewDoc(doc)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                    >
                      <Eye className="h-3.5 w-3.5" /> พรีวิว
                    </button>
                  )}
                  <a
                    href={doc.file_url}
                    download={doc.download_name || undefined}
                    target={doc.file_type === "link" ? "_blank" : undefined}
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg bg-blue-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800"
                  >
                    <Download className="h-3.5 w-3.5" /> ดาวน์โหลด
                  </a>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      <DocumentPreviewModal doc={previewDoc} onClose={() => setPreviewDoc(null)} />
    </div>
  );
}
