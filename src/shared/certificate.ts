export interface CertificateSettings {
  is_certificate_enabled: boolean;
  cert_prefix: string;
  cert_year: string;
  cert_issue_date: string;
  cert_signer_name: string;
  cert_signer_title: string;
}

export const DEFAULT_CERT_SETTINGS: CertificateSettings = {
  is_certificate_enabled: true,
  cert_prefix: "สญ.กพผ.",
  cert_year: "2569",
  cert_issue_date: "ให้ไว้ ณ วันที่ 11 ธันวาคม พ.ศ. 2569",
  cert_signer_name: "นายประดิษฐ์ วังพฤกษ์",
  cert_signer_title: "ผู้อำนวยการโรงเรียนส่วนบุญโญปถัมภ์ ลำพูน",
};

export function isRecordCompletedForCert(status: string | null | undefined): boolean {
  return status === "submitted" || status === "reviewed";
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
  const cleanPrefix = (prefix || DEFAULT_CERT_SETTINGS.cert_prefix).trim();
  const cleanYear = (year || DEFAULT_CERT_SETTINGS.cert_year).trim();
  const padded = String(Math.max(1, Math.floor(seq))).padStart(4, "0");
  return `${cleanPrefix} ค${padded}/${cleanYear}`;
}

export function buildVerifyCode(seq: number, year: string): string {
  const cleanYear = (year || DEFAULT_CERT_SETTINGS.cert_year).replace(/[^0-9A-Za-z]/g, "") || "2569";
  const padded = String(Math.max(1, Math.floor(seq))).padStart(4, "0");
  return `SBY-${cleanYear}-${padded}`;
}

export function buildTeacherVerifyCode(seq: number, year: string): string {
  const cleanYear = (year || DEFAULT_CERT_SETTINGS.cert_year).replace(/[^0-9A-Za-z]/g, "") || "2569";
  const padded = String(Math.max(1, Math.floor(seq))).padStart(4, "0");
  return `SBY-T-${cleanYear}-${padded}`;
}

export function buildVerifyUrl(origin: string, verifyCode: string): string {
  const base = (origin || "https://camp.sbycom.com").replace(/\/+$/, "");
  return `${base}/#certificate?verify=${encodeURIComponent(verifyCode)}`;
}
