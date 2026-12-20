import { TARGET_SCHOOL_NAMES, type ProgramCode } from "./projectData";

export interface StudentImportRow {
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
}

export interface RosterParseError {
  rowNumber: number;
  message: string;
}

export interface RosterParseResult {
  validRows: StudentImportRow[];
  errors: RosterParseError[];
}

function normalizeHeader(h: string): string {
  return String(h || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "")
    .replace(/[._-]/g, "");
}

function getValue(row: Record<string, unknown>, aliases: string[]): string {
  const entries = Object.entries(row);
  for (const alias of aliases) {
    const target = normalizeHeader(alias);
    for (const [k, v] of entries) {
      if (normalizeHeader(k) === target && v !== undefined && v !== null && String(v).trim() !== "") {
        return String(v).trim();
      }
    }
  }
  return "";
}

export function normalizeProgram(raw: string): ProgramCode | null {
  const s = raw.trim().toUpperCase();
  if (!s) return null;
  if (s.includes("SMTE") || s.includes("วิทย์-คณิต")) return "SMTE";
  if (s.includes("STEM") || s.includes("สะเต็ม")) return "STEM";
  if (s === "GM" || s.includes("GIFTED") || s.includes("คณิต")) return "GM";
  return null;
}

export function normalizeSchool(raw: string): string {
  const s = raw.trim();
  if (!s) return TARGET_SCHOOL_NAMES[0];
  if (s.includes("สันป่ายาง")) return "โรงเรียนเทศบาลสันป่ายางหลวง";
  if (s.includes("ธนรัตน์")) return "โรงเรียนธนรัตน์วิทยา";
  if (s.includes("รพีเลิศ")) return "โรงเรียนรพีเลิศวิทยา";
  if (s.includes("ดรุณ")) return "โรงเรียนดรุณพัฒนา";
  return s;
}

export function normalizeGrade(raw: string): string {
  const s = raw.trim().replace(/\s+/g, "");
  if (s === "4" || s === "ม4" || s === "ม.4") return "ม.4";
  if (s === "5" || s === "ม5" || s === "ม.5") return "ม.5";
  if (s === "6" || s === "ม6" || s === "ม.6") return "ม.6";
  return s || "ม.4";
}

function splitFullName(fullName: string): { prefix: string; firstName: string; lastName: string } {
  let clean = fullName.trim().replace(/\s+/g, " ");
  let prefix = "";
  const prefixes = ["นางสาว", "นาย", "เด็กชาย", "เด็กหญิง", "ด.ช.", "ด.ญ.", "น.ส."];
  for (const p of prefixes) {
    if (clean.startsWith(p)) {
      prefix = p;
      clean = clean.slice(p.length).trim();
      break;
    }
  }
  const parts = clean.split(" ").filter(Boolean);
  const firstName = parts[0] || "";
  const lastName = parts.slice(1).join(" ") || "-";
  return { prefix, firstName, lastName };
}

export function parseRosterRows(rawRows: Array<Record<string, unknown>>): RosterParseResult {
  const validRows: StudentImportRow[] = [];
  const errors: RosterParseError[] = [];
  const seenIds = new Set<string>();

  rawRows.forEach((raw, idx) => {
    const rowNumber = idx + 2; // Excel header is row 1
    const studentId = getValue(raw, ["student_id", "studentid", "รหัสนักเรียน", "รหัส", "id", "เลขประจำตัว"]);
    if (!studentId) {
      errors.push({ rowNumber, message: "ไม่พบรหัสนักเรียน" });
      return;
    }
    if (seenIds.has(studentId)) {
      errors.push({ rowNumber, message: `รหัสนักเรียนซ้ำในไฟล์: ${studentId}` });
      return;
    }

    let prefix = getValue(raw, ["prefix", "คำนำหน้า", "คำนำหน้าชื่อ"]);
    let firstName = getValue(raw, ["first_name", "firstname", "ชื่อ", "ชื่อจริง"]);
    let lastName = getValue(raw, ["last_name", "lastname", "นามสกุล", "สกุล"]);
    const fullName = getValue(raw, ["fullname", "name", "ชื่อ-สกุล", "ชื่อสกุล", "ชื่อ-นามสกุล"]);

    if (!firstName && fullName) {
      const split = splitFullName(fullName);
      prefix = prefix || split.prefix;
      firstName = split.firstName;
      lastName = lastName || split.lastName;
    }

    if (!firstName) {
      errors.push({ rowNumber, message: `ไม่พบชื่อนักเรียน (รหัส ${studentId})` });
      return;
    }

    const gradeRaw = getValue(raw, ["grade", "ระดับชั้น", "ชั้น", "ชั้นเรียน"]);
    const grade = normalizeGrade(gradeRaw);
    const room = getValue(raw, ["room", "ห้อง", "ห้องเรียน"]) || "1";
    const programRaw = getValue(raw, ["program", "แผนการเรียน", "โปรแกรม", "แผน", "ห้องพิเศษ"]);
    const program = normalizeProgram(programRaw);
    if (!program) {
      errors.push({ rowNumber, message: `แผนการเรียนไม่ถูกต้อง "${programRaw}" (รองรับ SMTE, STEM, GM)` });
      return;
    }

    const schoolRaw = getValue(raw, ["target_school", "school", "โรงเรียนเครือข่าย", "โรงเรียนเป้าหมาย", "โรงเรียน", "ทีมโรงเรียน"]);
    const targetSchool = normalizeSchool(schoolRaw);
    const activityRole = getValue(raw, ["activity_role", "role", "บทบาท", "หน้าที่", "บทบาทหน้าที่", "ตำแหน่ง"]);
    const emailRaw = getValue(raw, ["email", "อีเมล", "อีเมลโรงเรียน", "gmail"]);
    const email = emailRaw.toLowerCase();

    seenIds.add(studentId);
    validRows.push({
      student_id: studentId,
      prefix,
      first_name: firstName,
      last_name: lastName || "-",
      grade,
      room,
      program,
      target_school: targetSchool,
      activity_role: activityRole,
      email,
    });
  });

  return { validRows, errors };
}
