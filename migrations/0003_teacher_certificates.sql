-- Migration 0003: Teacher / Organizing Committee E-Certificates

CREATE TABLE IF NOT EXISTS teacher_certificates (
  email TEXT PRIMARY KEY,
  cert_seq INTEGER NOT NULL UNIQUE,
  cert_number TEXT NOT NULL UNIQUE,
  verify_code TEXT NOT NULL UNIQUE,
  issued_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_teacher_certificates_verify_code ON teacher_certificates (verify_code);
