import {
  EVALUATION_DIMENSIONS,
  EVALUATION_QUESTIONS,
  PROGRAMS,
  TARGET_SCHOOL_NAMES,
  type ProgramCode,
} from "./projectData";

export type EvaluationRow = {
  program: string;
  grade: string;
  room: string;
  target_school: string;
  avg_score?: number;
} & Record<`q${"01" | "02" | "03" | "04" | "05" | "06" | "07" | "08" | "09" | "10" | "11" | "12" | "13" | "14" | "15"}`, number>;

export interface StudentSummaryRow {
  program: ProgramCode;
  grade: string;
  room: string;
  target_school: string;
  submission_status: "not_started" | "draft" | "submitted" | "reviewed";
  has_evaluated: number;
}

export interface StatMetric {
  count: number;
  mean: number;
  sd: number;
  satisfiedCount: number; // score >= 4
  satisfiedPercent: number;
  qualityLabel: string;
}

export interface ItemStat extends StatMetric {
  key: string;
  number: number;
  dimensionId: number;
  text: string;
}

export interface DimensionStat extends StatMetric {
  id: number;
  title: string;
  shortTitle: string;
}

export interface BreakdownStat {
  key: string;
  label: string;
  total: number;
  notStarted: number;
  draft: number;
  submitted: number;
  reviewed: number;
  completed: number; // submitted + reviewed
  completionPercent: number;
  evaluated: number;
  evaluatedPercent: number;
}

export function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function interpretMeanScore(mean: number): string {
  if (mean <= 0) return "ยังไม่มีข้อมูล";
  if (mean >= 4.5) return "มากที่สุด";
  if (mean >= 3.5) return "มาก";
  if (mean >= 2.5) return "ปานกลาง";
  if (mean >= 1.5) return "น้อย";
  return "น้อยที่สุด";
}

export function computeMetric(values: number[]): StatMetric {
  const count = values.length;
  if (count === 0) {
    return {
      count: 0,
      mean: 0,
      sd: 0,
      satisfiedCount: 0,
      satisfiedPercent: 0,
      qualityLabel: "ยังไม่มีข้อมูล",
    };
  }
  const sum = values.reduce((acc, v) => acc + v, 0);
  const mean = sum / count;
  const variance =
    count > 1
      ? values.reduce((acc, v) => acc + Math.pow(v - mean, 2), 0) / (count - 1)
      : 0;
  const sd = Math.sqrt(variance);
  const satisfiedCount = values.filter((v) => v >= 4).length;
  const satisfiedPercent = (satisfiedCount / count) * 100;
  return {
    count,
    mean: round2(mean),
    sd: round2(sd),
    satisfiedCount,
    satisfiedPercent: round2(satisfiedPercent),
    qualityLabel: interpretMeanScore(round2(mean)),
  };
}

export function computeEvaluationStats(rows: EvaluationRow[]): {
  overall: StatMetric;
  dimensions: DimensionStat[];
  items: ItemStat[];
} {
  const itemStats: ItemStat[] = EVALUATION_QUESTIONS.map((q) => {
    const vals = rows.map((r) => Number(r[q.key])).filter((v) => v >= 1 && v <= 5);
    return {
      key: q.key,
      number: q.number,
      dimensionId: q.dimensionId,
      text: q.text,
      ...computeMetric(vals),
    };
  });

  const dimensionStats: DimensionStat[] = EVALUATION_DIMENSIONS.map((d) => {
    const qKeys = EVALUATION_QUESTIONS.filter((q) => q.dimensionId === d.id).map((q) => q.key);
    const vals = rows.map((r) => {
      const nums = qKeys.map((k) => Number(r[k])).filter((v) => v >= 1 && v <= 5);
      return nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : 0;
    }).filter((v) => v > 0);
    return {
      id: d.id,
      title: d.title,
      shortTitle: d.shortTitle,
      ...computeMetric(vals),
    };
  });

  const overallPerStudent = rows
    .map((r) => {
      const nums = EVALUATION_QUESTIONS.map((q) => Number(r[q.key])).filter((v) => v >= 1 && v <= 5);
      return nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : 0;
    })
    .filter((v) => v > 0);

  return {
    overall: computeMetric(overallPerStudent),
    dimensions: dimensionStats,
    items: itemStats,
  };
}

function makeBreakdown(key: string, label: string, list: StudentSummaryRow[]): BreakdownStat {
  const total = list.length;
  const notStarted = list.filter((s) => s.submission_status === "not_started").length;
  const draft = list.filter((s) => s.submission_status === "draft").length;
  const submitted = list.filter((s) => s.submission_status === "submitted").length;
  const reviewed = list.filter((s) => s.submission_status === "reviewed").length;
  const completed = submitted + reviewed;
  const evaluated = list.filter((s) => s.has_evaluated === 1).length;
  return {
    key,
    label,
    total,
    notStarted,
    draft,
    submitted,
    reviewed,
    completed,
    completionPercent: total > 0 ? round2((completed / total) * 100) : 0,
    evaluated,
    evaluatedPercent: total > 0 ? round2((evaluated / total) * 100) : 0,
  };
}

export function computeSubmissionBreakdown(students: StudentSummaryRow[]): {
  overall: BreakdownStat;
  byProgram: BreakdownStat[];
  bySchool: BreakdownStat[];
  byClassroom: BreakdownStat[];
} {
  const overall = makeBreakdown("all", "ทั้งหมด", students);

  const byProgram = PROGRAMS.map((p) =>
    makeBreakdown(
      p.code,
      p.name,
      students.filter((s) => s.program === p.code)
    )
  );

  const schoolNames = Array.from(
    new Set([...TARGET_SCHOOL_NAMES, ...students.map((s) => s.target_school).filter(Boolean)])
  );
  const bySchool = schoolNames.map((name) =>
    makeBreakdown(
      name,
      name.replace("โรงเรียน", "รร."),
      students.filter((s) => s.target_school === name)
    )
  );

  const roomKeys = Array.from(
    new Set(students.map((s) => `${s.grade}/${s.room} (${s.program})`))
  ).sort((a, b) => a.localeCompare(b, "th"));

  const byClassroom = roomKeys.map((rk) =>
    makeBreakdown(
      rk,
      rk,
      students.filter((s) => `${s.grade}/${s.room} (${s.program})` === rk)
    )
  );

  return { overall, byProgram, bySchool, byClassroom };
}

export interface R2QuotaCheckInput {
  currentUsedBytes: number;
  incomingBytes: number;
  softLimitBytes: number;
  mediaType: "photo" | "video" | "document";
  studentPhotoCount?: number;
  maxPhotosPerStudent?: number;
  studentUsedVideoBytes?: number;
  maxVideoBytesPerStudent?: number;
  isVideoUploadEnabled?: boolean;
}

export interface R2QuotaCheckResult {
  allowed: boolean;
  reason?: string;
  projectedTotalBytes: number;
  remainingBytes: number;
}

export function checkR2QuotaGuard(input: R2QuotaCheckInput): R2QuotaCheckResult {
  const projectedTotalBytes = input.currentUsedBytes + input.incomingBytes;
  const remainingBytes = Math.max(0, input.softLimitBytes - input.currentUsedBytes);

  if (input.incomingBytes <= 0) {
    return { allowed: false, reason: "ไฟล์ว่างหรือขนาดไม่ถูกต้อง", projectedTotalBytes, remainingBytes };
  }

  if (projectedTotalBytes > input.softLimitBytes) {
    const limitGb = (input.softLimitBytes / (1024 * 1024 * 1024)).toFixed(2);
    return {
      allowed: false,
      reason: `พื้นที่จัดเก็บ R2 เกินเพดานความปลอดภัย ${limitGb} GB (โควตาฟรี) กรุณาแนบลิงก์ Google Drive / YouTube แทน หรือติดต่อผู้ดูแลระบบ`,
      projectedTotalBytes,
      remainingBytes,
    };
  }

  if (input.mediaType === "photo") {
    const maxPhotos = input.maxPhotosPerStudent ?? 6;
    if ((input.studentPhotoCount ?? 0) >= maxPhotos) {
      return {
        allowed: false,
        reason: `อัปโหลดภาพถ่ายครบจำนวนสูงสุด ${maxPhotos} ภาพแล้ว`,
        projectedTotalBytes,
        remainingBytes,
      };
    }
    if (input.incomingBytes > 5 * 1024 * 1024) {
      return {
        allowed: false,
        reason: "ขนาดไฟล์รูปภาพต้องไม่เกิน 5 MB ต่อภาพ",
        projectedTotalBytes,
        remainingBytes,
      };
    }
  }

  if (input.mediaType === "video") {
    if (input.isVideoUploadEnabled === false) {
      return {
        allowed: false,
        reason: "ผู้ดูแลระบบปิดการอัปโหลดคลิปวิดีโอตรงชั่วคราว กรุณาแนบลิงก์ Google Drive หรือ YouTube แทน",
        projectedTotalBytes,
        remainingBytes,
      };
    }
    const maxVideo = input.maxVideoBytesPerStudent ?? 20 * 1024 * 1024;
    if ((input.studentUsedVideoBytes ?? 0) + input.incomingBytes > maxVideo) {
      const maxMb = Math.round(maxVideo / (1024 * 1024));
      return {
        allowed: false,
        reason: `ขนาดคลิปวิดีโอรวมต่อคนเกินโควตาที่กำหนด (${maxMb} MB) กรุณาย่อคลิปหรือแนบลิงก์ Google Drive / YouTube แทน`,
        projectedTotalBytes,
        remainingBytes,
      };
    }
  }

  if (input.mediaType === "document" && input.incomingBytes > 25 * 1024 * 1024) {
    return {
      allowed: false,
      reason: "ขนาดไฟล์เอกสารต้องไม่เกิน 25 MB",
      projectedTotalBytes,
      remainingBytes,
    };
  }

  return { allowed: true, projectedTotalBytes, remainingBytes: Math.max(0, input.softLimitBytes - projectedTotalBytes) };
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  let val = bytes;
  let idx = 0;
  while (val >= 1024 && idx < units.length - 1) {
    val /= 1024;
    idx++;
  }
  return `${val >= 100 || idx === 0 ? Math.round(val) : val.toFixed(2)} ${units[idx]}`;
}
