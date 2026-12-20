export type WorkerBindings = Omit<Env, "SESSION_SECRET" | "ALLOW_DEV_AUTH"> & {
  SESSION_SECRET?: string;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  ALLOW_DEV_AUTH?: string;
};

export interface SessionPayload {
  email: string;
  sub: string;
  name: string;
  picture?: string;
  exp: number;
}

export interface AuthContextVars {
  session: SessionPayload | null;
  isAdmin: boolean;
  isSuperAdmin: boolean;
  studentId: string | null;
}

export interface AppEnv {
  Bindings: WorkerBindings;
  Variables: AuthContextVars;
}

export interface ProjectSettingsRow {
  id: number;
  title: string;
  subtitle: string;
  event_date: string;
  is_submission_open: number;
  is_video_upload_enabled: number;
  r2_soft_limit_bytes: number;
  max_photos_per_student: number;
  max_video_bytes_per_student: number;
  google_client_id: string;
  updated_at: string;
}

export interface StudentRow {
  student_id: string;
  prefix: string;
  first_name: string;
  last_name: string;
  grade: string;
  room: string;
  program: "SMTE" | "STEM" | "GM";
  target_school: string;
  activity_role: string;
  email: string;
  bound_google_sub: string | null;
  bound_email: string | null;
  submission_status: "not_started" | "draft" | "submitted" | "reviewed";
  has_evaluated: number;
  created_at: string;
  updated_at: string;
}

export interface ActivityRecordRow {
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
  video_links_json: string;
  status: "draft" | "submitted" | "reviewed";
  teacher_comment: string;
  reviewed_by: string | null;
  reviewed_at: string | null;
  submitted_at: string | null;
  updated_at: string;
}

export interface MediaFileRow {
  id: string;
  student_id: string | null;
  r2_key: string;
  media_type: "photo" | "video" | "document";
  original_name: string;
  mime_type: string;
  size_bytes: number;
  caption: string;
  sort_order: number;
  uploaded_by: string;
  created_at: string;
}

export interface ProjectDocumentRow {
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

export function logJson(level: "info" | "error", message: string, meta?: Record<string, unknown>) {
  const line = JSON.stringify({
    level,
    message,
    ts: new Date().toISOString(),
    ...(meta || {}),
  });
  if (level === "error") console.error(line);
  else console.log(line);
}
