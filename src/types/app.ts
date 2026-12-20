import type { VideoLinkItem } from "../shared/authRules";
import type { ProgramCode } from "../shared/projectData";
import type { BreakdownStat, DimensionStat, ItemStat, StatMetric } from "../shared/stats";

export interface StudentInfo {
  student_id: string;
  prefix: string;
  first_name: string;
  last_name: string;
  grade: string;
  room: string;
  program: ProgramCode;
  target_school: string;
  activity_role: string;
  email: string;
  bound_google_sub?: string | null;
  bound_email?: string | null;
  submission_status: "not_started" | "draft" | "submitted" | "reviewed";
  has_evaluated: number;
  photo_count?: number;
  video_file_count?: number;
  video_link_count?: number;
  teacher_comment?: string | null;
  reviewed_by?: string | null;
  star_rating?: number;
  submitted_at?: string | null;
  cert_number?: string | null;
  verify_code?: string | null;
  updated_at?: string;
}

export interface ActivityRecord {
  student_id: string;
  target_school: string;
  activity_role: string;
  planning_text: string;
  preparation_text: string;
  execution_text: string;
  learning_reflection: string;
  obstacles_solutions: string;
  impression_text: string;
  suggestions_text: string;
  video_links: VideoLinkItem[];
  status: "draft" | "submitted" | "reviewed";
  star_rating?: number;
  teacher_comment: string;
  reviewed_by: string | null;
  reviewed_at: string | null;
  submitted_at: string | null;
  updated_at: string;
}

export interface MediaFile {
  id: string;
  student_id: string | null;
  r2_key: string;
  media_type: "photo" | "video" | "document";
  original_name: string;
  mime_type: string;
  size_bytes: number;
  caption: string;
  sort_order: number;
  url: string;
  created_at: string;
}

export interface ProjectDocument {
  id: string;
  title: string;
  category: string;
  description: string;
  file_url: string;
  download_name: string;
  r2_key: string | null;
  file_type: string;
  size_bytes: number;
  sort_order: number;
  is_visible: number;
  created_at: string;
}

export interface ProjectSettings {
  id?: number;
  title: string;
  subtitle: string;
  event_date: string;
  is_submission_open: boolean | number;
  is_video_upload_enabled: boolean | number;
  r2_soft_limit_bytes: number;
  max_photos_per_student: number;
  max_video_bytes_per_student: number;
  google_client_id?: string;
  is_certificate_enabled?: boolean | number;
  cert_prefix?: string;
  cert_year?: string;
  cert_start_number?: number;
  cert_issue_date?: string;
  cert_signer_name?: string;
  cert_signer_title?: string;
}

export interface CertificateRecord {
  student_id?: string;
  email?: string;
  cert_seq: number;
  cert_number: string;
  verify_code: string;
  issued_at: string;
}

export interface TeacherRecipient {
  email: string;
  display_name: string;
  role: "superadmin" | "admin";
}

export interface CertSettingsSummary {
  title: string;
  subtitle?: string;
  event_date: string;
  is_certificate_enabled?: boolean;
  cert_prefix?: string;
  cert_year?: string;
  cert_start_number?: number;
  cert_issue_date: string;
  cert_signer_name: string;
  cert_signer_title: string;
}

export interface TeacherCertificateItem {
  teacher: TeacherRecipient;
  certificate: CertificateRecord;
}

export interface StudentCertificatePayload {
  eligible: boolean;
  hasSubmittedRecord: boolean;
  hasEvaluated: boolean;
  isApproved: boolean;
  starRating: number;
  teacherComment: string;
  reviewedBy: string | null;
  certificateEnabled: boolean;
  student: StudentInfo | null;
  certificate: CertificateRecord | null;
  teacherCertificate?: TeacherCertificateItem | null;
  settings: CertSettingsSummary & {
    subtitle: string;
    is_certificate_enabled: boolean;
    cert_prefix: string;
    cert_year: string;
  };
}

export interface CertificateVerifyPayload {
  valid: boolean;
  recipientType?: "student" | "teacher";
  certificate: CertificateRecord;
  starRating?: number;
  student?: {
    prefix: string;
    first_name: string;
    last_name: string;
    grade: string;
    room: string;
    program: ProgramCode;
    target_school: string;
  } | null;
  teacher?: TeacherRecipient | null;
  settings: {
    title: string;
    event_date: string;
    cert_issue_date: string;
    cert_signer_name: string;
    cert_signer_title: string;
  };
}

export interface EvaluationData {
  student_id?: string;
  q01: number; q02: number; q03: number; q04: number; q05: number;
  q06: number; q07: number; q08: number; q09: number; q10: number;
  q11: number; q12: number; q13: number; q14: number; q15: number;
  avg_score?: number;
  top_learning: string;
  improvement_suggestion: string;
  submitted_at?: string;
  updated_at?: string;
}

export interface BookletEntry {
  student: StudentInfo;
  record: ActivityRecord | null;
  media: MediaFile[];
}

export interface BookletPayload {
  title: string;
  subtitle: string;
  entries: BookletEntry[];
}

export interface DashboardSummary {
  filters: {
    program: string;
    grade: string;
    room: string;
    targetSchool: string;
    availableRooms: string[];
  };
  kpiTargets: {
    volunteerParticipationTarget: number;
    volunteerParticipationActual: number;
    satisfactionTarget: number;
    satisfactionActual: number;
  };
  submissions: {
    overall: BreakdownStat;
    byProgram: BreakdownStat[];
    bySchool: BreakdownStat[];
    byClassroom: BreakdownStat[];
  };
  evaluations: {
    overall: StatMetric;
    dimensions: DimensionStat[];
    items: ItemStat[];
  };
  evaluationCount: number;
  reflections: Array<{
    program: string;
    grade: string;
    targetSchool: string;
    topLearning: string;
    improvementSuggestion: string;
  }>;
  samplePhotos: Array<{
    id: string;
    url: string;
    caption: string;
    program: string;
    targetSchool: string;
  }>;
}

export interface AuthUser {
  email: string;
  name: string;
  picture?: string;
  isAdmin: boolean;
  isSuperAdmin: boolean;
  student: StudentInfo | null;
  needsBinding: boolean;
}

export interface AuthConfig {
  schoolDomain: string;
  googleClientId: string;
  oauthRedirectEnabled: boolean;
  devAuthEnabled: boolean;
}

export interface StorageStats {
  totalBytes: number;
  photoBytes: number;
  videoBytes: number;
  documentBytes: number;
  fileCount: number;
  softLimitBytes: number;
  freeTierLimitBytes: number;
  settings: ProjectSettings | null;
}

export interface AdminUserRow {
  email: string;
  display_name: string;
  role: "superadmin" | "admin";
  added_by: string | null;
  created_at: string;
  cert_number?: string | null;
  verify_code?: string | null;
}

export interface AdminStudentEvaluationRow {
  student_id: string;
  prefix: string;
  first_name: string;
  last_name: string;
  grade: string;
  room: string;
  program: ProgramCode;
  target_school: string;
  submission_status: "not_started" | "draft" | "submitted" | "reviewed";
  has_evaluated: number;
  q01: number | null; q02: number | null; q03: number | null; q04: number | null; q05: number | null;
  q06: number | null; q07: number | null; q08: number | null; q09: number | null; q10: number | null;
  q11: number | null; q12: number | null; q13: number | null; q14: number | null; q15: number | null;
  avg_score: number | null;
  top_learning: string | null;
  improvement_suggestion: string | null;
  eval_submitted_at: string | null;
}
