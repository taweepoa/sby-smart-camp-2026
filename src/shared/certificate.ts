export interface CertificateSettings {
  is_certificate_enabled: boolean;
  cert_prefix: string;
  cert_year: string;
  cert_start_number: number;
  cert_issue_date: string;
  cert_signer_name: string;
  cert_signer_title: string;
}

export const DEFAULT_CERT_SETTINGS: CertificateSettings = {
  is_certificate_enabled: true,
  cert_prefix: "สญ.กพผ.",
  cert_year: "2569",
  cert_start_number: 1,
  cert_issue_date: "ให้ไว้ ณ วันที่ 11 ธันวาคม พ.ศ. 2569",
  cert_signer_name: "นายประดิษฐ์ วังพฤกษ์",
  cert_signer_title: "ผู้อำนวยการโรงเรียนส่วนบุญโญปถัมภ์ ลำพูน",
};

export function normalizeStartNumber(val: unknown): number {
  const n = Number(val);
  if (!Number.isFinite(n) || n < 1) return 1;
  return Math.min(999999, Math.floor(n));
}

export interface StarLevelInfo {
  stars: number;
  label: string;
  description: string;
}

export const STAR_LEVELS: Record<number, StarLevelInfo> = {
  5: {
    stars: 5,
    label: "ระดับดีเยี่ยม",
    description: "บันทึกข้อมูลครบถ้วน ลึกซึ้ง สะท้อนการเรียนรู้และจิตอาสาได้อย่างยอดเยี่ยม",
  },
  4: {
    stars: 4,
    label: "ระดับดีมาก",
    description: "บันทึกข้อมูลชัดเจน เรียบเรียงดี มีรายละเอียดและภาพประกอบครบถ้วน",
  },
  3: {
    stars: 3,
    label: "ระดับดี",
    description: "บันทึกข้อมูลครบถ้วนตามองค์ประกอบของกิจกรรม",
  },
  2: {
    stars: 2,
    label: "ระดับผ่านเกณฑ์",
    description: "บันทึกข้อมูลได้ตามเกณฑ์พื้นฐานที่กำหนด",
  },
  1: {
    stars: 1,
    label: "ระดับเข้าร่วมกิจกรรม",
    description: "ผ่านการเข้าร่วมกิจกรรมและบันทึกข้อมูลเบื้องต้น",
  },
};

export function getStarLevelMeta(stars: number | null | undefined): StarLevelInfo | null {
  const n = Math.round(Number(stars || 0));
  if (n < 1 || n > 5) return null;
  return STAR_LEVELS[n] || null;
}

export function isRecordSubmittedForReview(status: string | null | undefined): boolean {
  return status === "submitted" || status === "reviewed";
}

export function isRecordCompletedForCert(status: string | null | undefined): boolean {
  return status === "reviewed";
}

export function isCertificateEligible(
  submissionStatus: string | null | undefined,
  hasEvaluated: boolean | number | null | undefined
): boolean {
  return isRecordCompletedForCert(submissionStatus) && Boolean(hasEvaluated);
}

export function formatCertificateNumber(prefix: string, seq: number, year: string): string {
  const cleanPrefix = (prefix || DEFAULT_CERT_SETTINGS.cert_prefix).trim();
  const cleanYear = (year || DEFAULT_CERT_SETTINGS.cert_year).trim();
  const padded = String(Math.max(1, Math.floor(seq))).padStart(4, "0");
  return `${cleanPrefix} ${padded}/${cleanYear}`;
}

export function formatTeacherCertificateNumber(prefix: string, seq: number, year: string): string {
  return formatCertificateNumber(prefix, seq, year);
}

export function buildVerifyCode(seq: number, year: string): string {
  const cleanYear = (year || DEFAULT_CERT_SETTINGS.cert_year).replace(/[^0-9A-Za-z]/g, "") || "2569";
  const padded = String(Math.max(1, Math.floor(seq))).padStart(4, "0");
  return `SBY-${cleanYear}-${padded}`;
}

export function buildTeacherVerifyCode(seq: number, year: string): string {
  return buildVerifyCode(seq, year);
}

export function computeTeacherPreferredSeq(rosterIndex: number, startNumber = 1): number {
  return normalizeStartNumber(startNumber) + Math.max(0, Math.floor(rosterIndex));
}

export function computeNextStudentCertSeq(
  adminCount: number,
  maxTeacherSeq: number,
  maxStudentSeq: number,
  startNumber = 1
): number {
  const start = normalizeStartNumber(startNumber);
  const teacherReservedEnd = start + Math.max(0, Math.floor(adminCount)) - 1;
  return Math.max(teacherReservedEnd, maxTeacherSeq, maxStudentSeq) + 1;
}

export function buildVerifyUrl(origin: string, verifyCode: string): string {
  const base = (origin || "https://camp.sbycom.com").replace(/\/+$/, "");
  return `${base}/#certificate?verify=${encodeURIComponent(verifyCode)}`;
}
