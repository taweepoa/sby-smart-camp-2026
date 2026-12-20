import { Fragment } from "react";
import { PROGRAM_MAP, PROJECT_KPIS, SUBMISSION_STATUS_META } from "../../shared/projectData";
import type { BookletEntry, BookletPayload, DashboardSummary } from "../../types/app";
import { formatThaiDate } from "../../utils/pdfGenerator";

export const A4_STYLE: React.CSSProperties = {
  width: "794px",
  height: "1123px",
  boxSizing: "border-box",
  backgroundColor: "#ffffff",
  color: "#0f172a",
  fontFamily: "'Sarabun', 'IBM Plex Sans Thai', sans-serif",
  padding: "42px 48px",
  position: "relative",
  overflow: "hidden",
};

interface BookletPdfViewProps {
  booklet: BookletPayload;
  qrMap: Record<string, string>; // key -> dataUrl
  includeCover?: boolean;
}

export function BookletPdfView({ booklet, qrMap, includeCover = true }: BookletPdfViewProps) {
  const showCoverAndToc = includeCover && booklet.entries.length > 1;
  // Split TOC into chunks of 24 rows per page
  const tocChunks: BookletEntry[][] = [];
  if (showCoverAndToc) {
    for (let i = 0; i < booklet.entries.length; i += 24) {
      tocChunks.push(booklet.entries.slice(i, i + 24));
    }
  }

  return (
    <div className="font-doc">
      {showCoverAndToc && (
        <div
          className="pdf-a4-page"
          style={{
            ...A4_STYLE,
            padding: 0,
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            background: "linear-gradient(155deg, #1e3a8a 0%, #1e40af 45%, #0284c7 100%)",
            color: "#ffffff",
          }}
        >
          <div style={{ padding: "50px 56px 20px 56px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "16px", marginBottom: "20px" }}>
              <div
                style={{
                  backgroundColor: "#ffffff",
                  borderRadius: "14px",
                  padding: "6px",
                  width: "68px",
                  height: "68px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  boxShadow: "0 6px 16px rgba(15,23,42,0.22)",
                }}
              >
                <img
                  src="/images/school-logo.png"
                  alt="ตราโรงเรียนส่วนบุญโญปถัมภ์ ลำพูน"
                  crossOrigin="anonymous"
                  style={{ height: "56px", width: "auto", objectFit: "contain" }}
                />
              </div>
              <div
                style={{
                  display: "inline-block",
                  padding: "6px 18px",
                  borderRadius: "9999px",
                  backgroundColor: "rgba(255,255,255,0.16)",
                  fontSize: "14px",
                  letterSpacing: "0.02em",
                }}
              >
                โรงเรียนส่วนบุญโญปถัมภ์ ลำพูน · กลุ่มงานห้องเรียนพิเศษและโครงการพิเศษ
              </div>
            </div>
            <h1 style={{ fontSize: "40px", fontWeight: 700, lineHeight: 1.25, margin: 0 }}>
              SBY Smart Camp 2026
            </h1>
            <p style={{ fontSize: "24px", fontWeight: 500, color: "#fde68a", marginTop: "8px" }}>
              ปันสุข สนุกคิด พิชิตการเรียนรู้
            </p>
            <div
              style={{
                height: "4px",
                width: "96px",
                backgroundColor: "#fbbf24",
                borderRadius: "4px",
                margin: "24px 0",
              }}
            />
            <h2 style={{ fontSize: "22px", fontWeight: 600, lineHeight: 1.45, margin: 0 }}>
              {booklet.title}
            </h2>
            <p style={{ fontSize: "16px", color: "#dbeafe", marginTop: "8px" }}>{booklet.subtitle}</p>
          </div>

          <div style={{ padding: "0 56px", textAlign: "center" }}>
            <div
              style={{
                backgroundColor: "#ffffff",
                padding: "12px",
                borderRadius: "16px",
                display: "inline-block",
                boxShadow: "0 20px 40px rgba(15,23,42,0.3)",
              }}
            >
              <img
                src="/documents/sby_smart_camp_poster.jpg"
                alt="SBY Smart Camp Poster"
                crossOrigin="anonymous"
                style={{ height: "420px", width: "auto", borderRadius: "10px", objectFit: "contain" }}
              />
            </div>
          </div>

          <div
            style={{
              backgroundColor: "rgba(15,23,42,0.28)",
              padding: "28px 56px",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              fontSize: "14px",
            }}
          >
            <div>
              <div style={{ fontWeight: 700, fontSize: "15px" }}>
                ห้องเรียนพิเศษ SMTE · STEM · Gifted Math
              </div>
              <div style={{ color: "#e0f2fe", marginTop: "4px" }}>
                วันศุกร์ที่ 11 ธันวาคม พ.ศ. 2569 · โรงเรียนเครือข่าย 4 แห่ง
              </div>
            </div>
            <div style={{ textAlign: "right", color: "#fef3c7" }}>
              <div>จำนวนผลงานรวม</div>
              <div style={{ fontSize: "22px", fontWeight: 700 }}>{booklet.entries.length} คน</div>
            </div>
          </div>
        </div>
      )}

      {tocChunks.map((chunk, chunkIdx) => (
        <div key={`toc-${chunkIdx}`} className="pdf-a4-page" style={A4_STYLE}>
          <div style={{ borderBottom: "3px solid #1e3a8a", paddingBottom: "12px", marginBottom: "20px" }}>
            <div style={{ fontSize: "12px", color: "#64748b" }}>SBY Smart Camp 2026 : ปันสุข สนุกคิด พิชิตการเรียนรู้</div>
            <h2 style={{ fontSize: "22px", fontWeight: 700, color: "#1e3a8a", margin: "4px 0 0" }}>
              สารบัญรายชื่อผู้จัดทำ {tocChunks.length > 1 ? `(หน้า ${chunkIdx + 1}/${tocChunks.length})` : ""}
            </h2>
          </div>

          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "13px" }}>
            <thead>
              <tr style={{ backgroundColor: "#f1f5f9", color: "#0f172a" }}>
                <th style={{ border: "1px solid #cbd5e1", padding: "8px 6px", width: "44px" }}>ลำดับ</th>
                <th style={{ border: "1px solid #cbd5e1", padding: "8px 8px", textAlign: "left", width: "86px" }}>รหัส</th>
                <th style={{ border: "1px solid #cbd5e1", padding: "8px 8px", textAlign: "left" }}>ชื่อ–สกุล</th>
                <th style={{ border: "1px solid #cbd5e1", padding: "8px 6px", width: "110px" }}>ชั้น/แผนฯ</th>
                <th style={{ border: "1px solid #cbd5e1", padding: "8px 8px", textAlign: "left", width: "180px" }}>โรงเรียนเครือข่าย</th>
                <th style={{ border: "1px solid #cbd5e1", padding: "8px 6px", width: "76px" }}>สถานะ</th>
              </tr>
            </thead>
            <tbody>
              {chunk.map((entry, idx) => {
                const s = entry.student;
                const statusMeta = SUBMISSION_STATUS_META[s.submission_status];
                return (
                  <tr key={s.student_id}>
                    <td style={{ border: "1px solid #e2e8f0", padding: "6px", textAlign: "center" }}>
                      {chunkIdx * 24 + idx + 1}
                    </td>
                    <td style={{ border: "1px solid #e2e8f0", padding: "6px 8px" }}>{s.student_id}</td>
                    <td style={{ border: "1px solid #e2e8f0", padding: "6px 8px", fontWeight: 500 }}>
                      {s.prefix}{s.first_name} {s.last_name}
                    </td>
                    <td style={{ border: "1px solid #e2e8f0", padding: "6px", textAlign: "center" }}>
                      {s.grade}/{s.room} ({s.program})
                    </td>
                    <td style={{ border: "1px solid #e2e8f0", padding: "6px 8px", fontSize: "12px" }}>
                      {s.target_school.replace("โรงเรียน", "รร.")}
                    </td>
                    <td style={{ border: "1px solid #e2e8f0", padding: "6px", textAlign: "center", fontSize: "12px" }}>
                      {statusMeta.label}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <div style={{ position: "absolute", bottom: "26px", left: "48px", right: "48px", display: "flex", justifyContent: "space-between", fontSize: "11px", color: "#94a3b8", borderTop: "1px solid #e2e8f0", paddingTop: "8px" }}>
            <span>โรงเรียนส่วนบุญโญปถัมภ์ ลำพูน</span>
            <span>พิมพ์เมื่อ {formatThaiDate(new Date().toISOString())}</span>
          </div>
        </div>
      ))}

      {booklet.entries.map((entry, idx) => (
        <StudentRecordPages
          key={entry.student.student_id}
          entry={entry}
          index={idx + 1}
          total={booklet.entries.length}
          qrMap={qrMap}
        />
      ))}
    </div>
  );
}

function StudentRecordPages({
  entry,
  index,
  total,
  qrMap,
}: {
  entry: BookletEntry;
  index: number;
  total: number;
  qrMap: Record<string, string>;
}) {
  const s = entry.student;
  const r = entry.record;
  const prog = PROGRAM_MAP[s.program];
  const photos = entry.media.filter((m) => m.media_type === "photo");
  const videoFiles = entry.media.filter((m) => m.media_type === "video");
  const videoLinks = r?.video_links || [];
  const hasMediaPage = photos.length > 0 || videoFiles.length > 0 || videoLinks.length > 0 || Boolean(r?.teacher_comment);

  const sectionBox = (label: string, text: string, accentColor: string) => (
    <div
      style={{
        border: "1px solid #e2e8f0",
        borderLeft: `4px solid ${accentColor}`,
        borderRadius: "8px",
        padding: "10px 14px",
        marginBottom: "11px",
        backgroundColor: "#fafcff",
      }}
    >
      <div style={{ fontSize: "13px", fontWeight: 700, color: accentColor, marginBottom: "4px" }}>{label}</div>
      <div style={{ fontSize: "13px", lineHeight: 1.58, whiteSpace: "pre-wrap", color: "#1e293b", minHeight: "42px" }}>
        {text?.trim() || "— ยังไม่ได้บันทึกข้อมูล —"}
      </div>
    </div>
  );

  return (
    <>
      {/* Page 1: Student Info & Text Reflections */}
      <div className="pdf-a4-page" style={A4_STYLE}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            borderBottom: "3px solid #1e3a8a",
            paddingBottom: "10px",
            marginBottom: "14px",
            gap: "12px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <img
              src="/images/school-logo.png"
              alt="ตราโรงเรียนส่วนบุญโญปถัมภ์ ลำพูน"
              crossOrigin="anonymous"
              style={{ height: "54px", width: "auto", objectFit: "contain" }}
            />
            <div>
              <div style={{ fontSize: "11px", color: "#64748b", fontWeight: 600 }}>
                แบบรายงานผลการเข้าร่วมกิจกรรมพัฒนาผู้เรียน ม.ปลาย (บูรณาการจิตอาสา)
              </div>
              <div style={{ fontSize: "19px", fontWeight: 700, color: "#1e3a8a", marginTop: "2px" }}>
                SBY Smart Camp 2026 : ปันสุข สนุกคิด พิชิตการเรียนรู้
              </div>
              <div style={{ fontSize: "12px", color: "#475569" }}>
                โรงเรียนส่วนบุญโญปถัมภ์ ลำพูน · วันศุกร์ที่ 11 ธันวาคม พ.ศ. 2569
              </div>
            </div>
          </div>
          <div
            style={{
              backgroundColor: prog.color,
              color: "#ffffff",
              padding: "6px 12px",
              borderRadius: "8px",
              fontSize: "12px",
              fontWeight: 700,
              textAlign: "center",
            }}
          >
            <div>{prog.name}</div>
            <div style={{ fontSize: "10px", fontWeight: 400 }}>
              {total > 1 ? `คนที่ ${index}/${total}` : "รายงานรายบุคคล"}
            </div>
          </div>
        </div>

        {/* Student Profile Summary Box */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: "6px 18px",
            backgroundColor: "#f1f5f9",
            border: "1px solid #cbd5e1",
            borderRadius: "10px",
            padding: "11px 16px",
            marginBottom: "14px",
            fontSize: "13px",
          }}
        >
          <div><strong>ชื่อ–สกุล:</strong> {s.prefix}{s.first_name} {s.last_name}</div>
          <div><strong>รหัสนักเรียน:</strong> {s.student_id}</div>
          <div><strong>ระดับชั้น/ห้อง:</strong> {s.grade}/{s.room} ({prog.name})</div>
          <div><strong>สถานะ:</strong> {SUBMISSION_STATUS_META[s.submission_status].label}</div>
          <div style={{ gridColumn: "1 / -1" }}><strong>โรงเรียนเครือข่าย:</strong> {r?.target_school || s.target_school}</div>
          <div style={{ gridColumn: "1 / -1" }}><strong>บทบาทหน้าที่:</strong> {r?.activity_role || s.activity_role || "-"}</div>
        </div>

        {sectionBox("1. การวางแผนกิจกรรม (Planning)", r?.planning_text || "", "#1d4ed8")}
        {sectionBox("2. การจัดเตรียมอุปกรณ์และซักซ้อม (Preparation)", r?.preparation_text || "", "#0284c7")}
        {sectionBox("3. การเข้าร่วมและดำเนินกิจกรรม (Execution)", r?.execution_text || "", "#0f766e")}

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px", marginBottom: "11px" }}>
          <div style={{ border: "1px solid #e2e8f0", borderRadius: "8px", padding: "9px 12px", backgroundColor: "#fafcff" }}>
            <div style={{ fontSize: "12px", fontWeight: 700, color: "#0369a1", marginBottom: "3px" }}>
              สิ่งที่ได้เรียนรู้จากการสื่อสารกับน้อง
            </div>
            <div style={{ fontSize: "12px", lineHeight: 1.5, whiteSpace: "pre-wrap", color: "#1e293b" }}>
              {r?.learning_reflection?.trim() || "-"}
            </div>
          </div>
          <div style={{ border: "1px solid #e2e8f0", borderRadius: "8px", padding: "9px 12px", backgroundColor: "#fafcff" }}>
            <div style={{ fontSize: "12px", fontWeight: 700, color: "#b45309", marginBottom: "3px" }}>
              อุปสรรคที่พบและวิธีแก้ไข
            </div>
            <div style={{ fontSize: "12px", lineHeight: 1.5, whiteSpace: "pre-wrap", color: "#1e293b" }}>
              {r?.obstacles_solutions?.trim() || "-"}
            </div>
          </div>
        </div>

        {sectionBox("4. ความประทับใจและข้อเสนอแนะ (Impression & Reflection)", [r?.impression_text, r?.suggestions_text ? `\nข้อเสนอแนะ: ${r.suggestions_text}` : ""].filter(Boolean).join(""), "#6d28d9")}

        {!hasMediaPage && (
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "36px", marginTop: "24px", fontSize: "12px", textAlign: "center" }}>
            <div>
              <div style={{ marginTop: "28px" }}>ลงชื่อ .......................................................</div>
              <div>({s.prefix}{s.first_name} {s.last_name})</div>
              <div style={{ color: "#64748b" }}>นักเรียนผู้บันทึก</div>
            </div>
            <div>
              <div style={{ marginTop: "28px" }}>ลงชื่อ .......................................................</div>
              <div>(.......................................................)</div>
              <div style={{ color: "#64748b" }}>ครูที่ปรึกษา / ผู้ตรวจกิจกรรม</div>
            </div>
          </div>
        )}

        <div style={{ position: "absolute", bottom: "24px", left: "48px", right: "48px", display: "flex", justifyContent: "space-between", fontSize: "11px", color: "#94a3b8", borderTop: "1px solid #e2e8f0", paddingTop: "7px" }}>
          <span>รหัสนักเรียน {s.student_id} · {s.grade}/{s.room} ({s.program})</span>
          <span>SBY Smart Camp 2026 {hasMediaPage ? "· หน้า 1/2" : "· หน้า 1/1"}</span>
        </div>
      </div>

      {/* Page 2: Activity Photos + Video QR Codes + Teacher Comment + Signatures */}
      {hasMediaPage && (
        <div className="pdf-a4-page" style={A4_STYLE}>
          <div style={{ borderBottom: "2px solid #1e3a8a", paddingBottom: "8px", marginBottom: "14px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div>
              <div style={{ fontSize: "16px", fontWeight: 700, color: "#1e3a8a" }}>
                ประมวลภาพถ่ายและสื่อวิดีโอประกอบ
              </div>
              <div style={{ fontSize: "12px", color: "#475569" }}>
                {s.prefix}{s.first_name} {s.last_name} ({s.student_id}) · {r?.target_school || s.target_school}
              </div>
            </div>
            <div style={{ fontSize: "12px", color: "#64748b" }}>หน้า 2/2</div>
          </div>

          {photos.length > 0 && (
            <div style={{ marginBottom: "16px" }}>
              <div style={{ fontSize: "13px", fontWeight: 700, color: "#0f172a", marginBottom: "8px" }}>
                ภาพถ่ายกิจกรรม ({photos.length} ภาพ)
              </div>
              <div style={{ display: "grid", gridTemplateColumns: photos.length === 1 ? "1fr" : "1fr 1fr", gap: "12px" }}>
                {photos.slice(0, 6).map((p, pIdx) => (
                  <div
                    key={p.id}
                    style={{
                      border: "1px solid #cbd5e1",
                      borderRadius: "8px",
                      overflow: "hidden",
                      backgroundColor: "#f8fafc",
                    }}
                  >
                    <div
                      className="pdf-photo-frame"
                      style={{
                        height: photos.length <= 2 ? "220px" : photos.length <= 4 ? "175px" : "140px",
                        width: "100%",
                        backgroundColor: "#f1f5f9",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        overflow: "hidden",
                        padding: "4px",
                      }}
                    >
                      <img
                        src={p.url}
                        alt={p.caption || `ภาพที่ ${pIdx + 1}`}
                        crossOrigin="anonymous"
                        className="pdf-preserve-aspect"
                        style={{
                          maxWidth: "100%",
                          maxHeight: "100%",
                          width: "auto",
                          height: "auto",
                          display: "block",
                          borderRadius: "4px",
                        }}
                      />
                    </div>
                    <div style={{ padding: "6px 8px", fontSize: "11px", color: "#334155", lineHeight: 1.4, textAlign: "center" }}>
                      <strong>ภาพที่ {pIdx + 1}</strong>
                      {p.caption?.trim() ? `: ${p.caption.trim()}` : ""}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {(videoLinks.length > 0 || videoFiles.length > 0) && (
            <div style={{ marginBottom: "16px" }}>
              <div style={{ fontSize: "13px", fontWeight: 700, color: "#0f172a", marginBottom: "8px" }}>
                วิดีโอประกอบ (สแกน QR Code เพื่อรับชม)
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
                {videoLinks.slice(0, 4).map((vl) => {
                  const qr = qrMap[`link:${vl.url}`];
                  return (
                    <div
                      key={vl.id}
                      style={{
                        display: "flex",
                        gap: "10px",
                        alignItems: "center",
                        border: "1px solid #cbd5e1",
                        borderRadius: "8px",
                        padding: "8px",
                        backgroundColor: "#f8fafc",
                      }}
                    >
                      {qr && (
                        <img
                          src={qr}
                          alt="QR Video"
                          style={{ width: "76px", height: "76px", borderRadius: "6px", border: "1px solid #e2e8f0" }}
                        />
                      )}
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ fontSize: "12px", fontWeight: 700, color: "#1e3a8a" }}>{vl.title}</div>
                        <div style={{ fontSize: "10px", color: "#64748b", wordBreak: "break-all", marginTop: "2px" }}>
                          {vl.url}
                        </div>
                      </div>
                    </div>
                  );
                })}
                {videoFiles.slice(0, 2).map((vf) => {
                  const absUrl = `${window.location.origin}${vf.url}`;
                  const qr = qrMap[`file:${vf.id}`];
                  return (
                    <div
                      key={vf.id}
                      style={{
                        display: "flex",
                        gap: "10px",
                        alignItems: "center",
                        border: "1px solid #bae6fd",
                        borderRadius: "8px",
                        padding: "8px",
                        backgroundColor: "#f0f9ff",
                      }}
                    >
                      {qr && (
                        <img
                          src={qr}
                          alt="QR R2 Video"
                          style={{ width: "76px", height: "76px", borderRadius: "6px", border: "1px solid #bae6fd" }}
                        />
                      )}
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ fontSize: "12px", fontWeight: 700, color: "#0369a1" }}>
                          คลิปวิดีโอ: {vf.caption || vf.original_name}
                        </div>
                        <div style={{ fontSize: "10px", color: "#475569", wordBreak: "break-all", marginTop: "2px" }}>
                          {absUrl}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {r?.teacher_comment && (
            <div style={{ border: "1px solid #a7f3d0", borderLeft: "4px solid #059669", backgroundColor: "#ecfdf5", borderRadius: "8px", padding: "10px 14px", marginBottom: "14px" }}>
              <div style={{ fontSize: "12px", fontWeight: 700, color: "#065f46" }}>
                ความเห็นครูที่ปรึกษา / ผู้ตรวจสอบ {r.reviewed_by ? `(${r.reviewed_by})` : ""}
              </div>
              <div style={{ fontSize: "13px", color: "#064e3b", marginTop: "3px", whiteSpace: "pre-wrap" }}>
                {r.teacher_comment}
              </div>
            </div>
          )}

          <div style={{ position: "absolute", bottom: "60px", left: "48px", right: "48px", display: "grid", gridTemplateColumns: "1fr 1fr", gap: "36px", fontSize: "12px", textAlign: "center" }}>
            <div>
              <div>ลงชื่อ .......................................................</div>
              <div style={{ marginTop: "4px" }}>({s.prefix}{s.first_name} {s.last_name})</div>
              <div style={{ color: "#64748b" }}>นักเรียนผู้บันทึก</div>
            </div>
            <div>
              <div>ลงชื่อ .......................................................</div>
              <div style={{ marginTop: "4px" }}>(.......................................................)</div>
              <div style={{ color: "#64748b" }}>ครูที่ปรึกษา / ผู้ตรวจกิจกรรม</div>
            </div>
          </div>

          <div style={{ position: "absolute", bottom: "24px", left: "48px", right: "48px", display: "flex", justifyContent: "space-between", fontSize: "11px", color: "#94a3b8", borderTop: "1px solid #e2e8f0", paddingTop: "7px" }}>
            <span>รหัสนักเรียน {s.student_id} · {s.grade}/{s.room} ({s.program})</span>
            <span>SBY Smart Camp 2026 · หน้า 2/2</span>
          </div>
        </div>
      )}
    </>
  );
}

export function ProjectSummaryPdfView({ data }: { data: DashboardSummary }) {
  const { submissions, evaluations, kpiTargets, reflections, samplePhotos } = data;
  return (
    <div className="font-doc">
      {/* Page 1: Executive Summary & Participation Tables */}
      <div className="pdf-a4-page" style={A4_STYLE}>
        <div style={{ background: "linear-gradient(120deg, #1e3a8a, #0284c7)", color: "#fff", borderRadius: "12px", padding: "20px 24px", marginBottom: "18px", display: "flex", alignItems: "center", gap: "18px" }}>
          <div style={{ backgroundColor: "#ffffff", borderRadius: "12px", padding: "6px", width: "64px", height: "64px", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
            <img
              src="/images/school-logo.png"
              alt="ตราโรงเรียนส่วนบุญโญปถัมภ์ ลำพูน"
              crossOrigin="anonymous"
              style={{ height: "52px", width: "auto", objectFit: "contain" }}
            />
          </div>
          <div>
            <div style={{ fontSize: "12px", color: "#dbeafe" }}>รายงานสรุปผลการดำเนินโครงการ · โรงเรียนส่วนบุญโญปถัมภ์ ลำพูน</div>
            <h1 style={{ fontSize: "23px", fontWeight: 700, margin: "4px 0" }}>
              SBY Smart Camp 2026 : ปันสุข สนุกคิด พิชิตการเรียนรู้
            </h1>
            <div style={{ fontSize: "13px", color: "#fef3c7" }}>
              กลุ่มงานห้องเรียนพิเศษ SMTE · STEM · Gifted Math | วันศุกร์ที่ 11 ธันวาคม พ.ศ. 2569
            </div>
          </div>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "10px", marginBottom: "18px" }}>
          {[
            { label: "นักเรียนจิตอาสาทั้งหมด", value: `${submissions.overall.total} คน`, sub: "ในทะเบียนระบบ" },
            { label: "ส่งบันทึกกิจกรรมแล้ว", value: `${submissions.overall.completed} คน`, sub: `${submissions.overall.completionPercent}% (เป้า 100%)` },
            { label: "ผู้ตอบแบบประเมินโครงการ", value: `${data.evaluationCount} คน`, sub: `${submissions.overall.evaluatedPercent}%` },
            { label: "ความพึงพอใจเฉลี่ยรวม", value: evaluations.overall.count ? `${evaluations.overall.mean.toFixed(2)} / 5` : "-", sub: `ระดับดีขึ้นไป ${evaluations.overall.satisfiedPercent}%` },
          ].map((k) => (
            <div key={k.label} style={{ border: "1px solid #cbd5e1", borderRadius: "10px", padding: "12px", backgroundColor: "#f8fafc", textAlign: "center" }}>
              <div style={{ fontSize: "11px", color: "#475569" }}>{k.label}</div>
              <div style={{ fontSize: "20px", fontWeight: 700, color: "#1e3a8a", margin: "4px 0" }}>{k.value}</div>
              <div style={{ fontSize: "11px", color: "#0284c7" }}>{k.sub}</div>
            </div>
          ))}
        </div>

        <h2 style={{ fontSize: "15px", fontWeight: 700, color: "#1e3a8a", marginBottom: "6px" }}>
          1. สรุปผลการบันทึกข้อมูลแยกตามแผนการเรียน
        </h2>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "12px", marginBottom: "16px" }}>
          <thead>
            <tr style={{ backgroundColor: "#e0e7ff", color: "#1e3a8a" }}>
              <th style={{ border: "1px solid #c7d2fe", padding: "6px 8px", textAlign: "left" }}>แผนการเรียน</th>
              <th style={{ border: "1px solid #c7d2fe", padding: "6px" }}>ทั้งหมด</th>
              <th style={{ border: "1px solid #c7d2fe", padding: "6px" }}>ยังไม่เริ่ม</th>
              <th style={{ border: "1px solid #c7d2fe", padding: "6px" }}>ฉบับร่าง</th>
              <th style={{ border: "1px solid #c7d2fe", padding: "6px" }}>ส่งแล้ว/ตรวจแล้ว</th>
              <th style={{ border: "1px solid #c7d2fe", padding: "6px" }}>ร้อยละความสำเร็จ</th>
              <th style={{ border: "1px solid #c7d2fe", padding: "6px" }}>ประเมินแล้ว</th>
            </tr>
          </thead>
          <tbody>
            {submissions.byProgram.map((r) => (
              <tr key={r.key}>
                <td style={{ border: "1px solid #e2e8f0", padding: "6px 8px", fontWeight: 600 }}>{r.label}</td>
                <td style={{ border: "1px solid #e2e8f0", padding: "6px", textAlign: "center" }}>{r.total}</td>
                <td style={{ border: "1px solid #e2e8f0", padding: "6px", textAlign: "center" }}>{r.notStarted}</td>
                <td style={{ border: "1px solid #e2e8f0", padding: "6px", textAlign: "center" }}>{r.draft}</td>
                <td style={{ border: "1px solid #e2e8f0", padding: "6px", textAlign: "center" }}>{r.completed}</td>
                <td style={{ border: "1px solid #e2e8f0", padding: "6px", textAlign: "center", fontWeight: 600 }}>{r.completionPercent}%</td>
                <td style={{ border: "1px solid #e2e8f0", padding: "6px", textAlign: "center" }}>{r.evaluated} ({r.evaluatedPercent}%)</td>
              </tr>
            ))}
          </tbody>
        </table>

        <h2 style={{ fontSize: "15px", fontWeight: 700, color: "#1e3a8a", marginBottom: "6px" }}>
          2. สรุปผลการบันทึกข้อมูลแยกตามโรงเรียนเครือข่าย 4 แห่ง
        </h2>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "12px", marginBottom: "16px" }}>
          <thead>
            <tr style={{ backgroundColor: "#e0f2fe", color: "#0c4a6e" }}>
              <th style={{ border: "1px solid #bae6fd", padding: "6px 8px", textAlign: "left" }}>โรงเรียนเครือข่าย</th>
              <th style={{ border: "1px solid #bae6fd", padding: "6px" }}>ทั้งหมด</th>
              <th style={{ border: "1px solid #bae6fd", padding: "6px" }}>ฉบับร่าง</th>
              <th style={{ border: "1px solid #bae6fd", padding: "6px" }}>ส่งแล้ว/ตรวจแล้ว</th>
              <th style={{ border: "1px solid #bae6fd", padding: "6px" }}>ร้อยละ</th>
              <th style={{ border: "1px solid #bae6fd", padding: "6px" }}>ประเมินแล้ว</th>
            </tr>
          </thead>
          <tbody>
            {submissions.bySchool.map((r) => (
              <tr key={r.key}>
                <td style={{ border: "1px solid #e2e8f0", padding: "6px 8px", fontWeight: 500 }}>{r.key}</td>
                <td style={{ border: "1px solid #e2e8f0", padding: "6px", textAlign: "center" }}>{r.total}</td>
                <td style={{ border: "1px solid #e2e8f0", padding: "6px", textAlign: "center" }}>{r.draft}</td>
                <td style={{ border: "1px solid #e2e8f0", padding: "6px", textAlign: "center" }}>{r.completed}</td>
                <td style={{ border: "1px solid #e2e8f0", padding: "6px", textAlign: "center", fontWeight: 600 }}>{r.completionPercent}%</td>
                <td style={{ border: "1px solid #e2e8f0", padding: "6px", textAlign: "center" }}>{r.evaluated} ({r.evaluatedPercent}%)</td>
              </tr>
            ))}
          </tbody>
        </table>

        <h2 style={{ fontSize: "15px", fontWeight: 700, color: "#1e3a8a", marginBottom: "6px" }}>
          3. สรุปผลการประเมินเทียบตัวชี้วัดความสำเร็จของโครงการ
        </h2>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "12px", marginBottom: "14px" }}>
          <thead>
            <tr style={{ backgroundColor: "#ecfdf5", color: "#065f46" }}>
              <th style={{ border: "1px solid #a7f3d0", padding: "6px 8px", textAlign: "left" }}>ตัวชี้วัด</th>
              <th style={{ border: "1px solid #a7f3d0", padding: "6px", width: "130px" }}>ค่าเป้าหมาย</th>
              <th style={{ border: "1px solid #a7f3d0", padding: "6px", width: "150px" }}>ผลการดำเนินงาน</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td style={{ border: "1px solid #e2e8f0", padding: "6px 8px" }}>ความพึงพอใจระดับดีขึ้นไป (คะแนน ≥ 4 จาก 5)</td>
              <td style={{ border: "1px solid #e2e8f0", padding: "6px", textAlign: "center" }}>≥ {kpiTargets.satisfactionTarget}%</td>
              <td style={{ border: "1px solid #e2e8f0", padding: "6px", textAlign: "center", fontWeight: 700, color: kpiTargets.satisfactionActual >= kpiTargets.satisfactionTarget ? "#059669" : "#b45309" }}>
                {evaluations.overall.count ? `${kpiTargets.satisfactionActual}% (${evaluations.overall.qualityLabel})` : "ยังไม่มีข้อมูล"}
              </td>
            </tr>
            <tr>
              <td style={{ border: "1px solid #e2e8f0", padding: "6px 8px" }}>นักเรียนจิตอาสามีส่วนร่วมเตรียมและส่งบันทึกกิจกรรม</td>
              <td style={{ border: "1px solid #e2e8f0", padding: "6px", textAlign: "center" }}>{kpiTargets.volunteerParticipationTarget}%</td>
              <td style={{ border: "1px solid #e2e8f0", padding: "6px", textAlign: "center", fontWeight: 700, color: kpiTargets.volunteerParticipationActual >= kpiTargets.volunteerParticipationTarget ? "#059669" : "#b45309" }}>
                {submissions.overall.total ? `${kpiTargets.volunteerParticipationActual}%` : "ยังไม่มีข้อมูล"}
              </td>
            </tr>
            {PROJECT_KPIS.slice(0, 2).map((k) => (
              <tr key={k.metric}>
                <td style={{ border: "1px solid #e2e8f0", padding: "6px 8px" }}>{k.metric}</td>
                <td style={{ border: "1px solid #e2e8f0", padding: "6px", textAlign: "center" }}>{k.target}</td>
                <td style={{ border: "1px solid #e2e8f0", padding: "6px", textAlign: "center", color: "#64748b" }}>อ้างอิงจาก {k.tool}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div style={{ position: "absolute", bottom: "24px", left: "48px", right: "48px", display: "flex", justifyContent: "space-between", fontSize: "11px", color: "#94a3b8", borderTop: "1px solid #e2e8f0", paddingTop: "7px" }}>
          <span>เอกสารสรุปผลโครงการ SBY Smart Camp 2026</span>
          <span>พิมพ์เมื่อ {formatThaiDate(new Date().toISOString())} · หน้า 1</span>
        </div>
      </div>

      {/* Page 2: Evaluation Item Statistics Table */}
      <div className="pdf-a4-page" style={A4_STYLE}>
        <div style={{ borderBottom: "3px solid #1e3a8a", paddingBottom: "8px", marginBottom: "14px" }}>
          <div style={{ fontSize: "12px", color: "#64748b" }}>SBY Smart Camp 2026 · รายงานผลการวิเคราะห์แบบประเมินโครงการ</div>
          <h2 style={{ fontSize: "19px", fontWeight: 700, color: "#1e3a8a", margin: "2px 0 0" }}>
            4. ผลการประเมินความพึงพอใจรายด้านและรายข้อ (N = {data.evaluationCount})
          </h2>
        </div>

        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "11.5px", marginBottom: "16px" }}>
          <thead>
            <tr style={{ backgroundColor: "#1e3a8a", color: "#ffffff" }}>
              <th style={{ border: "1px solid #1e3a8a", padding: "6px", width: "36px" }}>ข้อ</th>
              <th style={{ border: "1px solid #1e3a8a", padding: "6px 8px", textAlign: "left" }}>รายการประเมิน</th>
              <th style={{ border: "1px solid #1e3a8a", padding: "6px", width: "58px" }}>ค่าเฉลี่ย</th>
              <th style={{ border: "1px solid #1e3a8a", padding: "6px", width: "54px" }}>S.D.</th>
              <th style={{ border: "1px solid #1e3a8a", padding: "6px", width: "74px" }}>ดีขึ้นไป (%)</th>
              <th style={{ border: "1px solid #1e3a8a", padding: "6px", width: "78px" }}>แปลผล</th>
            </tr>
          </thead>
          <tbody>
            {evaluations.dimensions.map((dim) => {
              const items = evaluations.items.filter((i) => i.dimensionId === dim.id);
              return (
                <Fragment key={`dim-${dim.id}`}>
                  <tr style={{ backgroundColor: "#f1f5f9", fontWeight: 700 }}>
                    <td colSpan={2} style={{ border: "1px solid #cbd5e1", padding: "5px 8px", color: "#1e3a8a" }}>
                      {dim.title}
                    </td>
                    <td style={{ border: "1px solid #cbd5e1", padding: "5px", textAlign: "center" }}>{dim.count ? dim.mean.toFixed(2) : "-"}</td>
                    <td style={{ border: "1px solid #cbd5e1", padding: "5px", textAlign: "center" }}>{dim.count ? dim.sd.toFixed(2) : "-"}</td>
                    <td style={{ border: "1px solid #cbd5e1", padding: "5px", textAlign: "center" }}>{dim.count ? `${dim.satisfiedPercent}%` : "-"}</td>
                    <td style={{ border: "1px solid #cbd5e1", padding: "5px", textAlign: "center" }}>{dim.qualityLabel}</td>
                  </tr>
                  {items.map((it) => (
                    <tr key={it.key}>
                      <td style={{ border: "1px solid #e2e8f0", padding: "4px 6px", textAlign: "center" }}>{it.number}</td>
                      <td style={{ border: "1px solid #e2e8f0", padding: "4px 8px" }}>{it.text}</td>
                      <td style={{ border: "1px solid #e2e8f0", padding: "4px", textAlign: "center" }}>{it.count ? it.mean.toFixed(2) : "-"}</td>
                      <td style={{ border: "1px solid #e2e8f0", padding: "4px", textAlign: "center" }}>{it.count ? it.sd.toFixed(2) : "-"}</td>
                      <td style={{ border: "1px solid #e2e8f0", padding: "4px", textAlign: "center" }}>{it.count ? `${it.satisfiedPercent}%` : "-"}</td>
                      <td style={{ border: "1px solid #e2e8f0", padding: "4px", textAlign: "center" }}>{it.qualityLabel}</td>
                    </tr>
                  ))}
                </Fragment>
              );
            })}
            <tr style={{ backgroundColor: "#e0e7ff", fontWeight: 700, color: "#1e3a8a" }}>
              <td colSpan={2} style={{ border: "1px solid #a5b4fc", padding: "6px 8px" }}>สรุปค่าเฉลี่ยรวมทั้งโครงการ</td>
              <td style={{ border: "1px solid #a5b4fc", padding: "6px", textAlign: "center" }}>{evaluations.overall.count ? evaluations.overall.mean.toFixed(2) : "-"}</td>
              <td style={{ border: "1px solid #a5b4fc", padding: "6px", textAlign: "center" }}>{evaluations.overall.count ? evaluations.overall.sd.toFixed(2) : "-"}</td>
              <td style={{ border: "1px solid #a5b4fc", padding: "6px", textAlign: "center" }}>{evaluations.overall.count ? `${evaluations.overall.satisfiedPercent}%` : "-"}</td>
              <td style={{ border: "1px solid #a5b4fc", padding: "6px", textAlign: "center" }}>{evaluations.overall.qualityLabel}</td>
            </tr>
          </tbody>
        </table>

        <div style={{ fontSize: "11px", color: "#64748b", marginBottom: "14px" }}>
          เกณฑ์การแปลผลค่าเฉลี่ย: 4.50–5.00 = มากที่สุด | 3.50–4.49 = มาก | 2.50–3.49 = ปานกลาง | 1.50–2.49 = น้อย | 1.00–1.49 = น้อยที่สุด
        </div>

        <h2 style={{ fontSize: "15px", fontWeight: 700, color: "#1e3a8a", marginBottom: "6px" }}>
          5. สรุปข้อคิดเห็นและข้อเสนอแนะสำคัญ (ตัวอย่าง)
        </h2>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
          <div style={{ border: "1px solid #cbd5e1", borderRadius: "8px", padding: "10px 12px", backgroundColor: "#f8fafc" }}>
            <div style={{ fontSize: "12px", fontWeight: 700, color: "#0f766e", marginBottom: "4px" }}>สิ่งที่ได้รับ / ความประทับใจ</div>
            <ul style={{ margin: 0, paddingLeft: "16px", fontSize: "11.5px", lineHeight: 1.45 }}>
              {reflections.filter((x) => x.topLearning).slice(0, 5).map((x, idx) => (
                <li key={idx} style={{ marginBottom: "3px" }}>{x.topLearning}</li>
              ))}
              {reflections.filter((x) => x.topLearning).length === 0 && <li>ยังไม่มีข้อมูลความคิดเห็น</li>}
            </ul>
          </div>
          <div style={{ border: "1px solid #cbd5e1", borderRadius: "8px", padding: "10px 12px", backgroundColor: "#f8fafc" }}>
            <div style={{ fontSize: "12px", fontWeight: 700, color: "#b45309", marginBottom: "4px" }}>ข้อเสนอแนะเพื่อพัฒนาครั้งต่อไป</div>
            <ul style={{ margin: 0, paddingLeft: "16px", fontSize: "11.5px", lineHeight: 1.45 }}>
              {reflections.filter((x) => x.improvementSuggestion).slice(0, 5).map((x, idx) => (
                <li key={idx} style={{ marginBottom: "3px" }}>{x.improvementSuggestion}</li>
              ))}
              {reflections.filter((x) => x.improvementSuggestion).length === 0 && <li>ยังไม่มีข้อมูลข้อเสนอแนะ</li>}
            </ul>
          </div>
        </div>

        <div style={{ position: "absolute", bottom: "24px", left: "48px", right: "48px", display: "flex", justifyContent: "space-between", fontSize: "11px", color: "#94a3b8", borderTop: "1px solid #e2e8f0", paddingTop: "7px" }}>
          <span>เอกสารสรุปผลโครงการ SBY Smart Camp 2026</span>
          <span>หน้า 2</span>
        </div>
      </div>

      {/* Page 3: Photo Highlights & Sign-off (only if photos exist, else included below) */}
      <div className="pdf-a4-page" style={A4_STYLE}>
        <div style={{ borderBottom: "3px solid #1e3a8a", paddingBottom: "8px", marginBottom: "16px" }}>
          <h2 style={{ fontSize: "19px", fontWeight: 700, color: "#1e3a8a", margin: 0 }}>
            6. ประมวลภาพกิจกรรมและรับรองรายงานสรุปโครงการ
          </h2>
        </div>

        {samplePhotos.length > 0 ? (
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", marginBottom: "28px" }}>
            {samplePhotos.slice(0, 6).map((p) => (
              <div key={p.id} style={{ border: "1px solid #cbd5e1", borderRadius: "8px", overflow: "hidden", backgroundColor: "#f8fafc" }}>
                <div
                  className="pdf-photo-frame"
                  style={{
                    height: "170px",
                    width: "100%",
                    backgroundColor: "#f1f5f9",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    overflow: "hidden",
                    padding: "4px",
                  }}
                >
                  <img
                    src={p.url}
                    alt={p.caption || "ภาพกิจกรรม"}
                    crossOrigin="anonymous"
                    className="pdf-preserve-aspect"
                    style={{
                      maxWidth: "100%",
                      maxHeight: "100%",
                      width: "auto",
                      height: "auto",
                      display: "block",
                      borderRadius: "4px",
                    }}
                  />
                </div>
                <div style={{ padding: "5px 8px", fontSize: "11px", color: "#334155", textAlign: "center" }}>
                  <strong>{p.program}</strong> · {p.caption?.trim() || p.targetSchool.replace("โรงเรียน", "รร.")}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div style={{ border: "1px dashed #cbd5e1", borderRadius: "10px", padding: "32px", textAlign: "center", color: "#64748b", marginBottom: "36px" }}>
            ยังไม่มีภาพถ่ายจากบันทึกกิจกรรมที่ยืนยันส่งแล้ว
          </div>
        )}

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "40px", marginTop: "40px", fontSize: "13px", textAlign: "center" }}>
          <div>
            <div>ลงชื่อ ....................................................... ผู้รายงานผล</div>
            <div style={{ marginTop: "8px" }}>(นายทวีป นวคุณานนท์)</div>
            <div style={{ color: "#475569", fontSize: "12px" }}>หัวหน้ากลุ่มงานห้องเรียนพิเศษและโครงการพิเศษ</div>
            <div style={{ color: "#64748b", fontSize: "12px" }}>วันที่ .......... / .................... / ๒๕๖๙</div>
          </div>
          <div>
            <div>ลงชื่อ ....................................................... ผู้รับรองรายงาน</div>
            <div style={{ marginTop: "8px" }}>(นายประดิษฐ์ วังพฤกษ์)</div>
            <div style={{ color: "#475569", fontSize: "12px" }}>ผู้อำนวยการโรงเรียนส่วนบุญโญปถัมภ์ ลำพูน</div>
            <div style={{ color: "#64748b", fontSize: "12px" }}>วันที่ .......... / .................... / ๒๕๖๙</div>
          </div>
        </div>

        <div style={{ position: "absolute", bottom: "24px", left: "48px", right: "48px", display: "flex", justifyContent: "space-between", fontSize: "11px", color: "#94a3b8", borderTop: "1px solid #e2e8f0", paddingTop: "7px" }}>
          <span>โรงเรียนส่วนบุญโญปถัมภ์ ลำพูน · ฝ่ายบริหารวิชาการ</span>
          <span>หน้า 3</span>
        </div>
      </div>
    </div>
  );
}
