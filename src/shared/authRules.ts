export function normalizeEmail(email: string): string {
  return String(email || "").trim().toLowerCase();
}

export function extractDomain(email: string): string {
  const norm = normalizeEmail(email);
  const at = norm.lastIndexOf("@");
  return at >= 0 ? norm.slice(at + 1) : "";
}

export function parseAdminEmailList(csv: string): string[] {
  return String(csv || "")
    .split(",")
    .map((e) => normalizeEmail(e))
    .filter(Boolean);
}

export function isAllowedSchoolOrAdminEmail(
  email: string,
  schoolDomain: string,
  adminEmails: Iterable<string>
): { allowed: boolean; isSchoolEmail: boolean; isListedAdmin: boolean } {
  const norm = normalizeEmail(email);
  if (!norm || !norm.includes("@")) {
    return { allowed: false, isSchoolEmail: false, isListedAdmin: false };
  }
  const domain = extractDomain(norm);
  const isSchoolEmail = domain === schoolDomain.trim().toLowerCase();
  const adminSet = new Set(Array.from(adminEmails, (e) => normalizeEmail(e)));
  const isListedAdmin = adminSet.has(norm);
  return {
    allowed: isSchoolEmail || isListedAdmin,
    isSchoolEmail,
    isListedAdmin,
  };
}

export function extractStudentIdFromEmail(email: string): string | null {
  const norm = normalizeEmail(email);
  const local = norm.split("@")[0] || "";
  const match = local.match(/^(\d{4,10})$/);
  return match ? match[1] : null;
}

export function isSafeHttpUrl(url: string): boolean {
  try {
    const u = new URL(url);
    return u.protocol === "https:" || u.protocol === "http:";
  } catch {
    return false;
  }
}

export interface VideoLinkItem {
  id: string;
  title: string;
  url: string;
  platform: "google_drive" | "youtube" | "tiktok" | "canva" | "other";
}

export function detectVideoPlatform(url: string): VideoLinkItem["platform"] {
  const lower = url.toLowerCase();
  if (lower.includes("drive.google.com")) return "google_drive";
  if (lower.includes("youtube.com") || lower.includes("youtu.be")) return "youtube";
  if (lower.includes("tiktok.com")) return "tiktok";
  if (lower.includes("canva.com")) return "canva";
  return "other";
}

export function getVideoEmbedUrl(url: string): string | null {
  try {
    const u = new URL(url);
    const host = u.hostname.toLowerCase();
    if (host.includes("youtube.com")) {
      const v = u.searchParams.get("v");
      if (v) return `https://www.youtube.com/embed/${v}`;
      if (u.pathname.startsWith("/shorts/")) {
        return `https://www.youtube.com/embed/${u.pathname.replace("/shorts/", "").split("/")[0]}`;
      }
      if (u.pathname.startsWith("/embed/")) return url;
    }
    if (host.includes("youtu.be")) {
      const id = u.pathname.replace(/^\//, "").split("/")[0];
      if (id) return `https://www.youtube.com/embed/${id}`;
    }
    if (host.includes("drive.google.com")) {
      const fileMatch = u.pathname.match(/\/file\/d\/([^/]+)/);
      if (fileMatch) return `https://drive.google.com/file/d/${fileMatch[1]}/preview`;
      const id = u.searchParams.get("id");
      if (id) return `https://drive.google.com/file/d/${id}/preview`;
    }
    return null;
  } catch {
    return null;
  }
}
