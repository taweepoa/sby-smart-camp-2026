-- Migration 0002: E-Certificate settings and issued certificates registry

ALTER TABLE project_settings ADD COLUMN is_certificate_enabled INTEGER NOT NULL DEFAULT 1;
ALTER TABLE project_settings ADD COLUMN cert_prefix TEXT NOT NULL DEFAULT 'สญ.กพผ.';
ALTER TABLE project_settings ADD COLUMN cert_year TEXT NOT NULL DEFAULT '2569';
ALTER TABLE project_settings ADD COLUMN cert_issue_date TEXT NOT NULL DEFAULT 'ให้ไว้ ณ วันที่ 11 ธันวาคม พ.ศ. 2569';
ALTER TABLE project_settings ADD COLUMN cert_signer_name TEXT NOT NULL DEFAULT 'นายประดิษฐ์ วังพฤกษ์';
ALTER TABLE project_settings ADD COLUMN cert_signer_title TEXT NOT NULL DEFAULT 'ผู้อำนวยการโรงเรียนส่วนบุญโญปถัมภ์ ลำพูน';

CREATE TABLE IF NOT EXISTS certificates (
  student_id TEXT PRIMARY KEY REFERENCES students(student_id) ON DELETE CASCADE,
  cert_seq INTEGER NOT NULL UNIQUE,
  cert_number TEXT NOT NULL UNIQUE,
  verify_code TEXT NOT NULL UNIQUE,
  issued_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_certificates_verify_code ON certificates (verify_code);
