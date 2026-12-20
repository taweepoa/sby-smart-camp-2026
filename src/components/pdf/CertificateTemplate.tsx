import { getStarLevelMeta } from "../../shared/certificate";
import { PROGRAM_MAP } from "../../shared/projectData";
import type { CertificateRecord, StudentInfo, TeacherRecipient } from "../../types/app";

export interface CertificateTemplateProps {
  student?: Pick<
    StudentInfo,
    "student_id" | "prefix" | "first_name" | "last_name" | "grade" | "room" | "program" | "target_school"
  > | null;
  teacher?: TeacherRecipient | null;
  certificate: CertificateRecord;
  starRating?: number;
  settings: {
    title: string;
    event_date: string;
    cert_issue_date: string;
    cert_signer_name: string;
    cert_signer_title: string;
  };
  qrDataUrl?: string;
}

function CertStarIcon({ filled }: { filled: boolean }) {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" style={{ display: "inline-block", flexShrink: 0 }}>
      <path
        d="M12 2.2l2.92 5.91 6.53.95-4.72 4.6 1.11 6.5L12 17.09l-5.84 3.07 1.11-6.5-4.72-4.6 6.53-.95L12 2.2z"
        fill={filled ? "#eab308" : "#e2e8f0"}
        stroke={filled ? "#b45309" : "#cbd5e1"}
        strokeWidth="1.2"
      />
    </svg>
  );
}

function CornerOrnament({ position }: { position: "tl" | "tr" | "bl" | "br" }) {
  const transformMap = {
    tl: "none",
    tr: "scaleX(-1)",
    bl: "scaleY(-1)",
    br: "scale(-1, -1)",
  };
  const posStyle: React.CSSProperties = {
    position: "absolute",
    width: "92px",
    height: "92px",
    pointerEvents: "none",
    transform: transformMap[position],
    ...(position.includes("t") ? { top: "24px" } : { bottom: "24px" }),
    ...(position.includes("l") ? { left: "24px" } : { right: "24px" }),
  };

  return (
    <svg viewBox="0 0 100 100" style={posStyle} xmlns="http://www.w3.org/2000/svg">
      <path d="M4 4 L92 4 L92 10 L10 10 L10 92 L4 92 Z" fill="#102a68" />
      <path d="M16 16 L76 16 L76 20 L20 20 L20 76 L16 76 Z" fill="#c89b3c" />
      <path d="M26 26 C38 26, 46 32, 46 44 C36 40, 30 34, 26 26 Z" fill="#d4af37" opacity="0.9" />
      <circle cx="28" cy="28" r="4.5" fill="#b91c1c" />
      <circle cx="42" cy="18" r="2.2" fill="#e6c87a" />
      <circle cx="18" cy="42" r="2.2" fill="#e6c87a" />
    </svg>
  );
}

export function CertificateTemplate({
  student,
  teacher,
  certificate,
  starRating,
  settings,
  qrDataUrl,
}: CertificateTemplateProps) {
  const isTeacher = Boolean(teacher && !student);
  const starMeta = !isTeacher ? getStarLevelMeta(starRating) : null;
  const prog = student ? PROGRAM_MAP[student.program] : null;
  const fullName = isTeacher
    ? (teacher?.display_name || teacher?.email || "").trim()
    : `${student?.prefix || ""}${student?.first_name || ""} ${student?.last_name || ""}`.trim();
  const gradeDisplay = student
    ? student.grade.startsWith("ม.")
      ? `มัธยมศึกษาปีที่ ${student.grade.replace("ม.", "")}/${student.room}`
      : `${student.grade}/${student.room}`
    : "";

  return (
    <div
      className="pdf-cert-page"
      style={{
        width: "1123px",
        height: "794px",
        position: "relative",
        overflow: "hidden",
        backgroundColor: "#fffdf8",
        color: "#0f172a",
        fontFamily: "'Sarabun', 'IBM Plex Sans Thai', sans-serif",
        boxSizing: "border-box",
        padding: "24px",
      }}
    >
      {/* Subtle radial parchment sheen */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background:
            "radial-gradient(circle at 50% 42%, rgba(254, 243, 199, 0.28) 0%, rgba(255, 253, 248, 0) 64%)",
          pointerEvents: "none",
        }}
      />

      {/* Top & bottom royal navy accent bars */}
      <div
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          height: "12px",
          background: "linear-gradient(90deg, #0f2454 0%, #1d4ed8 50%, #0f2454 100%)",
        }}
      />
      <div
        style={{
          position: "absolute",
          bottom: 0,
          left: 0,
          right: 0,
          height: "12px",
          background: "linear-gradient(90deg, #0f2454 0%, #1d4ed8 50%, #0f2454 100%)",
        }}
      />

      {/* Outer Navy Border Frame */}
      <div
        style={{
          position: "relative",
          width: "100%",
          height: "100%",
          border: "4px solid #102a68",
          padding: "8px",
          boxSizing: "border-box",
        }}
      >
        {/* Inner Gold Double Frame */}
        <div
          style={{
            position: "relative",
            width: "100%",
            height: "100%",
            border: "2px solid #c89b3c",
            padding: "4px",
            boxSizing: "border-box",
          }}
        >
          <div
            style={{
              position: "relative",
              width: "100%",
              height: "100%",
              border: "1px solid #e6c87a",
              padding: "24px 56px 20px 56px",
              boxSizing: "border-box",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
            }}
          >
            {/* Watermark School Crest */}
            <img
              src="/images/school-logo.png"
              alt=""
              crossOrigin="anonymous"
              style={{
                position: "absolute",
                top: "50%",
                left: "50%",
                transform: "translate(-50%, -48%)",
                width: "350px",
                height: "auto",
                opacity: 0.055,
                pointerEvents: "none",
              }}
            />

            {/* Top Certificate Number */}
            <div
              className="cert-number-badge"
              style={{
                position: "absolute",
                top: "18px",
                right: "34px",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                minHeight: "38px",
                padding: "0 18px",
                fontSize: "14.5px",
                lineHeight: 1.4,
                fontWeight: 600,
                color: "#1e3a8a",
                backgroundColor: "rgba(255, 253, 248, 0.94)",
                borderRadius: "8px",
                border: "1.5px solid #d4af37",
                whiteSpace: "nowrap",
              }}
            >
              <span className="cert-number-badge-text" style={{ display: "inline-block" }}>
                เลขที่ {certificate.cert_number}
              </span>
            </div>

            {/* Header: Official School Logo & Institution Name */}
            <div style={{ textAlign: "center", position: "relative", zIndex: 2 }}>
              <img
                src="/images/school-logo.png"
                alt="ตราโรงเรียนส่วนบุญโญปถัมภ์ ลำพูน"
                crossOrigin="anonymous"
                style={{
                  height: "94px",
                  width: "auto",
                  margin: "0 auto 6px auto",
                  display: "block",
                }}
              />
              <div
                style={{
                  fontSize: "25px",
                  fontWeight: 700,
                  color: "#102a68",
                  letterSpacing: "0.02em",
                  lineHeight: 1.45,
                  paddingBottom: "6px",
                }}
              >
                โรงเรียนส่วนบุญโญปถัมภ์ ลำพูน
              </div>
              <div
                style={{
                  fontSize: "14.5px",
                  fontWeight: 500,
                  color: "#475569",
                  marginTop: "6px",
                  lineHeight: 1.45,
                }}
              >
                สำนักงานเขตพื้นที่การศึกษามัธยมศึกษาลำปาง ลำพูน
              </div>
            </div>

            {/* Center: Citation & Recipient Name */}
            <div
              style={{
                textAlign: "center",
                position: "relative",
                zIndex: 2,
                marginTop: "-4px",
              }}
            >
              <div
                className="cert-citation-lead"
                style={{ fontSize: "17px", fontWeight: 500, color: "#334155", lineHeight: 1.4 }}
              >
                ขอมอบเกียรติบัตรฉบับนี้ให้ไว้เพื่อแสดงว่า
              </div>

              <div
                className="cert-recipient-name"
                style={{
                  fontSize: "36px",
                  fontWeight: 700,
                  color: "#0f2454",
                  marginTop: "2px",
                  paddingBottom: "8px",
                  lineHeight: 1.4,
                  letterSpacing: "0.01em",
                }}
              >
                {fullName}
              </div>

              {/* Gold Ornamental Divider */}
              <div
                style={{
                  width: "340px",
                  height: "3px",
                  margin: "8px auto 11px auto",
                  background: "linear-gradient(90deg, transparent 0%, #c89b3c 20%, #eab308 50%, #c89b3c 80%, transparent 100%)",
                  borderRadius: "2px",
                }}
              />

              <div style={{ fontSize: "17px", fontWeight: 600, color: "#1e3a8a", lineHeight: 1.45 }}>
                {isTeacher
                  ? "ครูผู้ร่วมดำเนินการจัดกิจกรรม · โรงเรียนส่วนบุญโญปถัมภ์ ลำพูน"
                  : `นักเรียนชั้น${gradeDisplay} · ${prog?.fullName || ""} (${prog?.name || ""})`}
              </div>

              <div
                style={{
                  fontSize: "16.5px",
                  color: "#1e293b",
                  marginTop: "8px",
                  lineHeight: 1.55,
                }}
              >
                {isTeacher
                  ? "ได้ปฏิบัติหน้าที่เป็นคณะกรรมการและครูผู้ร่วมดำเนินการจัดกิจกรรมวิชาการอย่างดียิ่ง ในโครงการ"
                  : "ได้เข้าร่วมปฏิบัติหน้าที่จิตอาสาและจัดกิจกรรมวิชาการอย่างดียิ่ง ในโครงการ"}
              </div>

              <div
                style={{
                  fontSize: "22px",
                  fontWeight: 700,
                  color: "#9a6700",
                  marginTop: "4px",
                  lineHeight: 1.4,
                }}
              >
                “{settings.title} : ปันสุข สนุกคิด พิชิตการเรียนรู้”
              </div>

              <div style={{ fontSize: "15.5px", color: "#334155", marginTop: "5px", lineHeight: 1.4 }}>
                {isTeacher
                  ? `กิจกรรมพัฒนาผู้เรียนห้องเรียนพิเศษ (SMTE · STEM · Gifted Math) · ${settings.event_date}`
                  : `ณ ${student?.target_school || ""} · ${settings.event_date}`}
              </div>

              {starMeta && (
                <div style={{ marginTop: "8px", display: "flex", justifyContent: "center" }}>
                  <div
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "8px",
                      minHeight: "34px",
                      padding: "0 16px",
                      borderRadius: "9999px",
                      backgroundColor: "#fef9e7",
                      border: "1.5px solid #d4af37",
                    }}
                  >
                    <span style={{ display: "inline-flex", alignItems: "center", gap: "2px" }}>
                      {[1, 2, 3, 4, 5].map((n) => (
                        <CertStarIcon key={n} filled={n <= starMeta.stars} />
                      ))}
                    </span>
                    <span
                      className="cert-star-badge-text"
                      style={{
                        fontSize: "14px",
                        fontWeight: 700,
                        color: "#92400e",
                        lineHeight: 1.4,
                        display: "inline-block",
                      }}
                    >
                      ผลการประเมินการบันทึกกิจกรรม : {starMeta.label} ({starMeta.stars} ดาว)
                    </span>
                  </div>
                </div>
              )}

              <div style={{ fontSize: "14px", fontWeight: 500, color: "#1e293b", marginTop: "6px", lineHeight: 1.4 }}>
                ขออำนวยพรให้ประสบความสุข ความเจริญ และก้าวหน้าทางการศึกษาสืบไป
              </div>
              <div style={{ fontSize: "14.5px", fontWeight: 600, color: "#102a68", marginTop: "3px", lineHeight: 1.4 }}>
                {settings.cert_issue_date}
              </div>
            </div>

            {/* Bottom Row: Official Seal | Director Signature | QR Verification */}
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "180px 1fr 180px",
                alignItems: "end",
                position: "relative",
                zIndex: 2,
                paddingTop: "4px",
              }}
            >
              {/* Left: Event Seal */}
              <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
                <svg width="92" height="92" viewBox="0 0 110 110" xmlns="http://www.w3.org/2000/svg">
                  <circle cx="55" cy="55" r="50" fill="#fef9e7" stroke="#c89b3c" strokeWidth="3" />
                  <circle cx="55" cy="55" r="43" fill="none" stroke="#102a68" strokeWidth="1.5" strokeDasharray="3 2.5" />
                  <circle cx="55" cy="55" r="34" fill="#102a68" />
                  <text x="55" y="47" textAnchor="middle" fill="#fde68a" fontSize="12" fontWeight="700">
                    SBY
                  </text>
                  <text x="55" y="61" textAnchor="middle" fill="#ffffff" fontSize="9.5" fontWeight="700">
                    SMART CAMP
                  </text>
                  <text x="55" y="74" textAnchor="middle" fill="#fcd34d" fontSize="11" fontWeight="700">
                    2026
                  </text>
                </svg>
                <div style={{ fontSize: "10.5px", color: "#64748b", marginTop: "2px", fontWeight: 600 }}>
                  กลุ่มงานห้องเรียนพิเศษ
                </div>
              </div>

              {/* Center: Director Signature Block */}
              <div style={{ textAlign: "center", paddingBottom: "2px" }}>
                <div
                  style={{
                    height: "56px",
                    display: "flex",
                    alignItems: "flex-end",
                    justifyContent: "center",
                    marginBottom: "4px",
                  }}
                >
                  <img
                    src="/images/director-signature.png"
                    alt="ลายเซ็นผู้อำนวยการโรงเรียนส่วนบุญโญปถัมภ์ ลำพูน"
                    crossOrigin="anonymous"
                    style={{
                      height: "52px",
                      width: "auto",
                      maxWidth: "220px",
                      objectFit: "contain",
                      display: "block",
                    }}
                  />
                </div>
                <div style={{ fontSize: "17px", fontWeight: 700, color: "#0f2454", lineHeight: 1.38 }}>
                  ({settings.cert_signer_name})
                </div>
                <div style={{ fontSize: "14.5px", fontWeight: 500, color: "#334155", marginTop: "3px", lineHeight: 1.38 }}>
                  {settings.cert_signer_title}
                </div>
              </div>

              {/* Right: QR Verification */}
              <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
                {qrDataUrl ? (
                  <div
                    style={{
                      padding: "4px",
                      backgroundColor: "#ffffff",
                      border: "1.5px solid #c89b3c",
                      borderRadius: "8px",
                    }}
                  >
                    <img
                      src={qrDataUrl}
                      alt="QR ตรวจสอบเกียรติบัตร"
                      style={{ width: "74px", height: "74px", display: "block" }}
                    />
                  </div>
                ) : (
                  <div style={{ width: "84px", height: "84px" }} />
                )}
                <div style={{ fontSize: "10px", fontWeight: 700, color: "#1e3a8a", marginTop: "3px" }}>
                  {certificate.verify_code}
                </div>
                <div style={{ fontSize: "9.5px", color: "#64748b" }}>สแกนตรวจสอบเกียรติบัตร</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Four Gold-Navy Corner Ornaments */}
      <CornerOrnament position="tl" />
      <CornerOrnament position="tr" />
      <CornerOrnament position="bl" />
      <CornerOrnament position="br" />
    </div>
  );
}
