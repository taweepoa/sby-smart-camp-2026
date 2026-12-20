import { Hono } from "hono";
import { z } from "zod";
import { checkR2QuotaGuard } from "../../shared/stats";
import { requireAuth } from "../auth";
import type { AppEnv, MediaFileRow, ProjectSettingsRow } from "../types";
import { logJson } from "../types";

export const mediaRoutes = new Hono<AppEnv>();

const ALLOWED_PHOTO_MIMES = new Set(["image/jpeg", "image/png", "image/webp"]);
const ALLOWED_VIDEO_MIMES = new Set(["video/mp4", "video/webm", "video/quicktime"]);

function safeExt(filename: string, mime: string): string {
  const fromName = filename.includes(".") ? filename.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") : "";
  if (fromName && fromName.length <= 6) return fromName;
  if (mime === "image/jpeg") return "jpg";
  if (mime === "image/png") return "png";
  if (mime === "image/webp") return "webp";
  if (mime === "video/mp4") return "mp4";
  if (mime === "video/webm") return "webm";
  if (mime === "video/quicktime") return "mov";
  if (mime === "application/pdf") return "pdf";
  return "bin";
}

mediaRoutes.get("/:id", async (c) => {
  const id = c.req.param("id");
  const row = await c.env.DB.prepare("SELECT * FROM media_files WHERE id = ?")
    .bind(id)
    .first<MediaFileRow>();
  if (!row) {
    return c.json({ error: "ไม่พบไฟล์สื่อ" }, 404);
  }

  const object = await c.env.FILES_BUCKET.get(row.r2_key, {
    onlyIf: c.req.raw.headers,
    range: c.req.raw.headers,
  });

  if (object === null) {
    return c.json({ error: "ไม่พบไฟล์ใน R2 Storage" }, 404);
  }

  const headers = new Headers();
  object.writeHttpMetadata(headers);
  if (!headers.get("Content-Type")) headers.set("Content-Type", row.mime_type);
  headers.set("etag", object.httpEtag);
  headers.set("Cache-Control", "public, max-age=31536000, immutable");
  headers.set("Accept-Ranges", "bytes");

  if (!("body" in object) || object.body === null) {
    return new Response(null, { status: 304, headers });
  }

  if (object.range && "offset" in object.range) {
    const start = object.range.offset ?? 0;
    const length = object.range.length ?? row.size_bytes - start;
    headers.set("Content-Range", `bytes ${start}-${start + length - 1}/${row.size_bytes}`);
    headers.set("Content-Length", String(length));
    return new Response(object.body, { status: 206, headers });
  }

  return new Response(object.body, { status: 200, headers });
});

mediaRoutes.post("/upload", requireAuth, async (c) => {
  const session = c.get("session")!;
  const isAdmin = c.get("isAdmin");
  const studentId = c.get("studentId");

  const formData = await c.req.formData().catch(() => null);
  if (!formData) {
    return c.json({ error: "ไม่สามารถอ่านข้อมูลไฟล์ที่อัปโหลดได้" }, 400);
  }

  const file = formData.get("file");
  const mediaTypeRaw = String(formData.get("mediaType") || "photo");
  const caption = String(formData.get("caption") || "").trim().slice(0, 300);
  const targetStudentId = String(formData.get("studentId") || studentId || "").trim();

  if (!(file instanceof File)) {
    return c.json({ error: "กรุณาเลือกไฟล์ที่ต้องการอัปโหลด" }, 400);
  }

  if (mediaTypeRaw !== "photo" && mediaTypeRaw !== "video" && mediaTypeRaw !== "document") {
    return c.json({ error: "ประเภทไฟล์ไม่ถูกต้อง" }, 400);
  }
  const mediaType = mediaTypeRaw;

  if (mediaType === "document") {
    if (!isAdmin) return c.json({ error: "เฉพาะผู้ดูแลระบบเท่านั้นที่อัปโหลดเอกสารโครงการได้" }, 403);
  } else {
    if (!isAdmin && (!studentId || targetStudentId !== studentId)) {
      return c.json({ error: "คุณสามารถอัปโหลดสื่อได้เฉพาะบัญชีของตนเองเท่านั้น" }, 403);
    }
    if (!targetStudentId) {
      return c.json({ error: "ไม่พบรหัสนักเรียน กรุณาผูกบัญชีก่อนอัปโหลด" }, 400);
    }
  }

  if (mediaType === "photo" && !ALLOWED_PHOTO_MIMES.has(file.type)) {
    return c.json({ error: "รองรับเฉพาะไฟล์รูปภาพ JPEG, PNG หรือ WebP เท่านั้น" }, 400);
  }
  if (mediaType === "video" && !ALLOWED_VIDEO_MIMES.has(file.type)) {
    return c.json({ error: "รองรับเฉพาะไฟล์วิดีโอ MP4, WebM หรือ MOV เท่านั้น" }, 400);
  }

  const settings = await c.env.DB.prepare("SELECT * FROM project_settings WHERE id = 1").first<ProjectSettingsRow>();
  if (settings && settings.is_submission_open !== 1 && !isAdmin && mediaType !== "document") {
    return c.json({ error: "ขณะนี้ระบบปิดรับการอัปโหลดสื่อแล้ว" }, 403);
  }

  const [usageRow, studentPhotoRow, studentVideoRow] = await Promise.all([
    c.env.DB.prepare("SELECT COALESCE(SUM(size_bytes), 0) AS total FROM media_files").first<{ total: number }>(),
    targetStudentId && mediaType === "photo"
      ? c.env.DB.prepare("SELECT COUNT(*) AS cnt FROM media_files WHERE student_id = ? AND media_type = 'photo'")
          .bind(targetStudentId)
          .first<{ cnt: number }>()
      : Promise.resolve({ cnt: 0 }),
    targetStudentId && mediaType === "video"
      ? c.env.DB.prepare(
          "SELECT COALESCE(SUM(size_bytes), 0) AS total FROM media_files WHERE student_id = ? AND media_type = 'video'"
        )
          .bind(targetStudentId)
          .first<{ total: number }>()
      : Promise.resolve({ total: 0 }),
  ]);

  const guard = checkR2QuotaGuard({
    currentUsedBytes: usageRow?.total ?? 0,
    incomingBytes: file.size,
    softLimitBytes: settings?.r2_soft_limit_bytes ?? 8589934592,
    mediaType,
    studentPhotoCount: studentPhotoRow?.cnt ?? 0,
    maxPhotosPerStudent: settings?.max_photos_per_student ?? 6,
    studentUsedVideoBytes: studentVideoRow?.total ?? 0,
    maxVideoBytesPerStudent: settings?.max_video_bytes_per_student ?? 20971520,
    isVideoUploadEnabled: settings ? settings.is_video_upload_enabled === 1 : true,
  });

  if (!guard.allowed) {
    return c.json({ error: guard.reason }, 400);
  }

  const id = crypto.randomUUID();
  const ext = safeExt(file.name, file.type);
  const r2Key =
    mediaType === "document"
      ? `documents/${id}.${ext}`
      : `students/${targetStudentId}/${mediaType}s/${id}.${ext}`;

  await c.env.FILES_BUCKET.put(r2Key, file.stream(), {
    httpMetadata: {
      contentType: file.type || "application/octet-stream",
      cacheControl: "public, max-age=31536000, immutable",
    },
  });

  const now = new Date().toISOString();
  const sortOrder = mediaType === "photo" ? (studentPhotoRow?.cnt ?? 0) : 0;

  try {
    await c.env.DB.prepare(
      `INSERT INTO media_files (id, student_id, r2_key, media_type, original_name, mime_type, size_bytes, caption, sort_order, uploaded_by, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
      .bind(
        id,
        mediaType === "document" ? null : targetStudentId,
        r2Key,
        mediaType,
        file.name.slice(0, 250),
        file.type || "application/octet-stream",
        file.size,
        caption,
        sortOrder,
        session.email,
        now
      )
      .run();
  } catch (err) {
    // Cleanup orphan object if D1 insert fails
    await c.env.FILES_BUCKET.delete(r2Key).catch(() => {});
    logJson("error", "media metadata insert failed", {
      r2Key,
      error: err instanceof Error ? err.message : String(err),
    });
    return c.json({ error: "บันทึกข้อมูลไฟล์ไม่สำเร็จ" }, 500);
  }

  return c.json({
    media: {
      id,
      student_id: mediaType === "document" ? null : targetStudentId,
      r2_key: r2Key,
      media_type: mediaType,
      original_name: file.name,
      mime_type: file.type,
      size_bytes: file.size,
      caption,
      sort_order: sortOrder,
      url: `/api/media/${id}`,
      created_at: now,
    },
    remainingQuotaBytes: guard.remainingBytes,
  });
});

const patchMediaSchema = z.object({
  caption: z.string().max(300).optional(),
  sortOrder: z.number().int().min(0).max(50).optional(),
});

mediaRoutes.patch("/:id", requireAuth, async (c) => {
  const id = c.req.param("id");
  const isAdmin = c.get("isAdmin");
  const studentId = c.get("studentId");

  const row = await c.env.DB.prepare("SELECT * FROM media_files WHERE id = ?")
    .bind(id)
    .first<MediaFileRow>();
  if (!row) return c.json({ error: "ไม่พบไฟล์สื่อ" }, 404);
  if (!isAdmin && row.student_id !== studentId) {
    return c.json({ error: "ไม่มีสิทธิ์แก้ไขไฟล์นี้" }, 403);
  }

  const parsed = patchMediaSchema.safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) return c.json({ error: "ข้อมูลไม่ถูกต้อง" }, 400);

  const nextCaption = parsed.data.caption ?? row.caption;
  const nextSort = parsed.data.sortOrder ?? row.sort_order;
  await c.env.DB.prepare("UPDATE media_files SET caption = ?, sort_order = ? WHERE id = ?")
    .bind(nextCaption, nextSort, id)
    .run();

  return c.json({ media: { ...row, caption: nextCaption, sort_order: nextSort, url: `/api/media/${id}` } });
});

mediaRoutes.delete("/:id", requireAuth, async (c) => {
  const id = c.req.param("id");
  const isAdmin = c.get("isAdmin");
  const studentId = c.get("studentId");

  const row = await c.env.DB.prepare("SELECT * FROM media_files WHERE id = ?")
    .bind(id)
    .first<MediaFileRow>();
  if (!row) return c.json({ error: "ไม่พบไฟล์สื่อ" }, 404);
  if (!isAdmin && row.student_id !== studentId) {
    return c.json({ error: "ไม่มีสิทธิ์ลบไฟล์นี้" }, 403);
  }

  await c.env.FILES_BUCKET.delete(row.r2_key);
  await c.env.DB.prepare("DELETE FROM media_files WHERE id = ?").bind(id).run();
  return c.json({ deleted: true, freedBytes: row.size_bytes });
});
