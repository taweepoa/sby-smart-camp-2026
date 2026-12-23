export type ProgramCode = "SMTE" | "STEM" | "GM";

export interface ProgramInfo {
  code: ProgramCode;
  name: string;
  fullName: string;
  roomsPerGrade: number;
  studentsPerGrade: number;
  totalStudents: number;
  color: string;
  badgeClass: string;
  bgSoft: string;
  borderClass: string;
}

export const PROGRAMS: ProgramInfo[] = [
  {
    code: "SMTE",
    name: "SMTE",
    fullName: "ห้องเรียนพิเศษวิทยาศาสตร์ คณิตศาสตร์ เทคโนโลยีและสิ่งแวดล้อม",
    roomsPerGrade: 1,
    studentsPerGrade: 30,
    totalStudents: 90,
    color: "#7c3aed",
    badgeClass: "bg-violet-100 text-violet-800 border-violet-200",
    bgSoft: "bg-violet-50",
    borderClass: "border-violet-200",
  },
  {
    code: "STEM",
    name: "STEM",
    fullName: "ห้องเรียนพิเศษสะเต็มศึกษา",
    roomsPerGrade: 1,
    studentsPerGrade: 36,
    totalStudents: 108,
    color: "#0284c7",
    badgeClass: "bg-sky-100 text-sky-800 border-sky-200",
    bgSoft: "bg-sky-50",
    borderClass: "border-sky-200",
  },
  {
    code: "GM",
    name: "Gifted Math",
    fullName: "ห้องเรียนพิเศษคณิตศาสตร์ (Gifted Math)",
    roomsPerGrade: 1,
    studentsPerGrade: 36,
    totalStudents: 108,
    color: "#059669",
    badgeClass: "bg-emerald-100 text-emerald-800 border-emerald-200",
    bgSoft: "bg-emerald-50",
    borderClass: "border-emerald-200",
  },
];

export const PROGRAM_MAP: Record<ProgramCode, ProgramInfo> = {
  SMTE: PROGRAMS[0],
  STEM: PROGRAMS[1],
  GM: PROGRAMS[2],
};

export const GRADES = ["ม.4", "ม.5", "ม.6"] as const;

export const ACTIVITY_PHOTO_GALLERY_URL =
  "https://drive.google.com/drive/folders/10d5-wwLyjcSCxjDQOqq6eH-Y7bKAONCr";

export const TARGET_SCHOOLS = [
  {
    id: "spy",
    name: "โรงเรียนเทศบาลสันป่ายางหลวง",
    shortName: "สันป่ายางหลวง",
    targetStudents: "45–60 คน (ป.4–6 เน้น ป.6)",
    volunteerTeam: "ทีมที่ 1 (~76–77 คน)",
    letterUrl: "/documents/letter_sanpayangluang.pdf",
    photoGalleryUrl: "https://drive.google.com/drive/folders/1Jk59QBhXWzfmKBocFHF2bdG9DOSfa17B",
    accent: "from-indigo-600 to-blue-500",
  },
  {
    id: "tnr",
    name: "โรงเรียนธนรัตน์วิทยา",
    shortName: "ธนรัตน์วิทยา",
    targetStudents: "45–60 คน (ป.4–6 เน้น ป.6)",
    volunteerTeam: "ทีมที่ 2 (~76–77 คน)",
    letterUrl: "/documents/letter_thanaratwittaya.pdf",
    photoGalleryUrl: "https://drive.google.com/drive/folders/1KCVZPd1Hje-0pOddivtmWui3k7goJ8dU",
    accent: "from-sky-600 to-cyan-500",
  },
  {
    id: "rpl",
    name: "โรงเรียนรพีเลิศวิทยา",
    shortName: "รพีเลิศวิทยา",
    targetStudents: "45–60 คน (ป.4–6 เน้น ป.6)",
    volunteerTeam: "ทีมที่ 3 (~76–77 คน)",
    letterUrl: "/documents/letter_rapeelertwittaya.pdf",
    photoGalleryUrl: "https://drive.google.com/drive/folders/1DPvoDibrgoxBO5AZSZ2q1nT4tvCo3kwO",
    accent: "from-emerald-600 to-teal-500",
  },
  {
    id: "drp",
    name: "โรงเรียนดรุณพัฒนา",
    shortName: "ดรุณพัฒนา",
    targetStudents: "45–60 คน (ป.4–6 เน้น ป.6)",
    volunteerTeam: "ทีมที่ 4 (~76–77 คน)",
    letterUrl: "/documents/letter_darunpattana.pdf",
    photoGalleryUrl: "https://drive.google.com/drive/folders/1q4eO2z9yoU7vsmwBYlcxZaUF8Dj7qEyv",
    accent: "from-amber-600 to-orange-500",
  },
] as const;

export const TARGET_SCHOOL_NAMES = TARGET_SCHOOLS.map((s) => s.name);

export const ACTIVITY_ROLES = [
  "ทีมประจำฐานที่ 1 (SMTE : เวทมนตร์เคมี)",
  "ทีมประจำฐานที่ 2 (STEM : วิศวกรน้อย)",
  "ทีมประจำฐานที่ 3 (Gifted Math : Math Mystery)",
  "พี่เลี้ยงประจำกลุ่มย่อย (ดูแลน้องกลุ่ม A/B/C)",
  "พิธีกร / ลงทะเบียน / สื่อและภาพถ่าย / ประเมินผล",
  "ฝ่ายจัดเตรียมอุปกรณ์และสวัสดิการ",
] as const;

export const SUBMISSION_STATUS_META = {
  not_started: {
    label: "ยังไม่บันทึก",
    badgeClass: "bg-slate-100 text-slate-600 border-slate-200",
  },
  draft: {
    label: "ฉบับร่าง",
    badgeClass: "bg-amber-100 text-amber-800 border-amber-200",
  },
  submitted: {
    label: "ส่งแล้ว",
    badgeClass: "bg-sky-100 text-sky-800 border-sky-200",
  },
  reviewed: {
    label: "ตรวจแล้ว",
    badgeClass: "bg-emerald-100 text-emerald-800 border-emerald-200",
  },
} as const;

export interface ActivityBaseInfo {
  number: number;
  program: ProgramCode;
  title: string;
  subtitle: string;
  skills: string;
  mission: string;
  timeline25: Array<{ step: string; minutes: number }>;
  equipment: string[];
  questions: string[];
  safety: string;
  passportScores: { knowledge: number; teamwork: number; explanation: number; total: number };
}

export const ACTIVITY_BASES: ActivityBaseInfo[] = [
  {
    number: 1,
    program: "SMTE",
    title: "ฐานที่ 1 : เวทมนตร์เคมี ปฏิกิริยาสุดหรรษา",
    subtitle: "ห้องเรียนพิเศษ SMTE — กิจกรรมวิทยาศาสตร์และการทดลอง",
    skills: "กรด–เบส อินดิเคเตอร์ ปฏิกิริยาเคมี และการสังเกต",
    mission:
      "ใช้น้ำกะหล่ำปลีม่วงเป็นอินดิเคเตอร์ทดสอบน้ำมะนาว น้ำส้มสายชู น้ำเปล่า และสารละลายเบกกิ้งโซดา ก่อนจำแนกกรด/กลาง/เบส และสาธิตภูเขาไฟฟองฟู่",
    timeline25: [
      { step: "ทำนายผล", minutes: 4 },
      { step: "ทดลองเปลี่ยนสี", minutes: 10 },
      { step: "ภูเขาไฟฟองฟู่", minutes: 7 },
      { step: "สรุปและประทับตรา", minutes: 4 },
    ],
    equipment: [
      "น้ำกะหล่ำปลีม่วงเตรียมล่วงหน้า",
      "สารตัวอย่างเจือจาง (มะนาว น้ำส้มสายชู น้ำเปล่า เบกกิ้งโซดา)",
      "แก้วใส ถาดรอง หลอดหยด ฉลาก",
      "แว่นตานิรภัย กระดาษเช็ด ถุงขยะ และจุดล้างมือ",
    ],
    questions: [
      "สีที่เปลี่ยนแปลว่าอะไร?",
      "ทำไมเบกกิ้งโซดากับน้ำส้มสายชูจึงเกิดฟอง?",
    ],
    safety:
      "ห้ามกินหรือชิมสาร หลีกเลี่ยงผงซักฟอก/น้ำยาทำความสะอาดที่ไม่ทราบส่วนประกอบ ห้ามปิดภาชนะขณะเกิดแก๊ส ครูควบคุมการทดลองตลอดเวลา",
    passportScores: { knowledge: 5, teamwork: 3, explanation: 2, total: 10 },
  },
  {
    number: 2,
    program: "STEM",
    title: "ฐานที่ 2 : วิศวกรน้อย พิชิตภารกิจ",
    subtitle: "ห้องเรียนพิเศษ STEM — กิจกรรมออกแบบเชิงวิศวกรรมและเทคโนโลยี",
    skills: "แรง โครงสร้าง กระบวนการออกแบบเชิงวิศวกรรม และ Teamwork",
    mission:
      "สร้างสะพานจากหลอดกาแฟและเทปกาวให้ข้ามช่องว่างที่กำหนดแล้วรับน้ำหนักดินน้ำมันได้มากที่สุด โดยจำกัดวัสดุเท่ากันทุกทีมย่อย (กิจกรรมเสริม: สาธิตจรวดลูกโป่งบนเชือก)",
    timeline25: [
      { step: "ตั้งโจทย์และสาธิต", minutes: 4 },
      { step: "ออกแบบและสร้างสะพาน", minutes: 12 },
      { step: "ทดสอบรับน้ำหนัก", minutes: 6 },
      { step: "สรุปและประทับตรา", minutes: 3 },
    ],
    equipment: [
      "หลอดกาแฟ และเทปกาว",
      "กรรไกรปลายมน",
      "ดินน้ำมัน และถ้วยวางน้ำหนัก",
      "ฐานรองรับสองด้าน แผ่นรอง/ไม้บรรทัด",
    ],
    questions: [
      "ทำไมสะพานบางแบบจึงแข็งแรงกว่า?",
      "ถ้าใช้วัสดุเท่าเดิมจะปรับโครงสร้างอย่างไร?",
    ],
    safety:
      "งดยิงหรือปล่อยจรวดขวดแรงดันจริงและอุปกรณ์ที่เสี่ยงกระเด็นถูกผู้อื่น สาธิตเฉพาะจรวดลูกโป่งบนเชือกเมื่อมีเวลา",
    passportScores: { knowledge: 5, teamwork: 3, explanation: 2, total: 10 },
  },
  {
    number: 3,
    program: "GM",
    title: "ฐานที่ 3 : Math Mystery ภารกิจถอดรหัสลับ",
    subtitle: "ห้องเรียนพิเศษ GM (Gifted Math) — กิจกรรมเกมและปริศนาคณิตศาสตร์",
    skills: "การคำนวณ ตรรกะ แบบรูป เรขาคณิต และการแก้ปัญหา",
    mission:
      "แบ่งทีมย่อยผ่าน 3 ด่าน ได้แก่ เกม 24, ปริศนาตรรกะ/แบบรูป และ Tangram เพื่อรวบรวมรหัสเปิดกล่องสมบัติ Escape Box",
    timeline25: [
      { step: "แนะนำโจทย์และกติกา", minutes: 3 },
      { step: "แก้ปริศนา 3 ด่าน", minutes: 15 },
      { step: "เปิดกล่อง Escape Box", minutes: 4 },
      { step: "อธิบายวิธีคิด/ประทับตรา", minutes: 3 },
    ],
    equipment: [
      "การ์ดโจทย์ 3 ระดับ (ป.4 / ป.5 / ป.6)",
      "ชุด Tangram และกล่องรหัส Escape Box",
      "นาฬิกาจับเวลา ดินสอ กระดาษทด",
      "เฉลยและคำใบ้เป็นขั้นสำหรับพี่ประจำฐาน",
    ],
    questions: [
      "มีคำตอบหรือวิธีคิดแบบอื่นหรือไม่?",
      "เราจะตรวจสอบความสมเหตุสมผลของรหัสอย่างไร?",
    ],
    safety:
      "ให้คำใบ้เป็นขั้นและไม่เฉลยเร็วเกินไป คะแนนมุ่งส่งเสริมความร่วมมือมากกว่าความเร็ว",
    passportScores: { knowledge: 6, teamwork: 2, explanation: 2, total: 10 },
  },
];

export const ROTATION_SCHEDULE = [
  { round: "รอบที่ 1", time: "13.10–13.35 น.", groupA: "ฐานที่ 1 (SMTE)", groupB: "ฐานที่ 2 (STEM)", groupC: "ฐานที่ 3 (GM)" },
  { round: "รอบที่ 2", time: "13.40–14.05 น.", groupA: "ฐานที่ 2 (STEM)", groupB: "ฐานที่ 3 (GM)", groupC: "ฐานที่ 1 (SMTE)" },
  { round: "รอบที่ 3", time: "14.10–14.35 น.", groupA: "ฐานที่ 3 (GM)", groupB: "ฐานที่ 1 (SMTE)", groupC: "ฐานที่ 2 (STEM)" },
] as const;

export const FULL_DAY_SCHEDULE = [
  { time: "09.00–09.30 น.", activity: "ลงทะเบียนใต้ถุนห้องโสตทัศนศึกษา 1 ณ โรงเรียนส่วนบุญโญปถัมภ์ ลำพูน", owner: "ทีมลงทะเบียน / ครู" },
  { time: "09.30–11.30 น.", activity: "จัดเตรียมอุปกรณ์และเตรียมความพร้อมคณะทำงาน (แบ่งเป็น 4 ทีม ประจำแต่ละโรงเรียน)", owner: "ทุกทีม / ครู" },
  { time: "11.30–12.30 น.", activity: "เดินทางออกไปยังโรงเรียนเครือข่ายทั้ง 4 แห่ง (สันป่ายางหลวง, ธนรัตน์วิทยา, รพีเลิศวิทยา, ดรุณพัฒนา)", owner: "ครู / คณะทำงาน 4 ทีม" },
  { time: "12.30–13.00 น.", activity: "จัดเตรียมสถานที่ อุปกรณ์ประจำทั้ง 3 ฐาน ตรวจความปลอดภัย และต้อนรับผู้เข้าร่วม", owner: "ทุกทีม" },
  { time: "13.00–13.10 น.", activity: "พิธีเปิด Ice Breaking แบ่งกลุ่ม A/B/C และแจก Smart Passport", owner: "พิธีกร / พี่เลี้ยง" },
  { time: "13.10–14.35 น.", activity: "ดำเนินกิจกรรมเวียนฐาน 3 รอบ (ฐานละ 25 นาที + เปลี่ยนฐาน 5 นาที)", owner: "ทีมฐาน / พี่เลี้ยง" },
  { time: "14.35–14.40 น.", activity: "รวมกลุ่มและรวบรวม Smart Passport", owner: "พี่เลี้ยง" },
  { time: "14.40–15.00 น.", activity: "สรุปบทเรียน มอบรางวัล/การ์ดแรงบันดาลใจ ประเมินผล ถ่ายภาพ และปิดกิจกรรม", owner: "พิธีกร / ครู" },
  { time: "15.00–16.00 น.", activity: "เก็บอุปกรณ์และเดินทางกลับถึงโรงเรียนส่วนบุญโญปถัมภ์ ลำพูน", owner: "ทุกทีม / ครู" },
] as const;

export const PROJECT_OBJECTIVES = [
  "เพื่อให้นักเรียนห้องเรียนพิเศษนำความรู้ไปใช้ในการจัดกิจกรรมจิตอาสาและบริการวิชาการแก่โรงเรียนเครือข่าย",
  "เพื่อส่งเสริมการคิดวิเคราะห์ การแก้ปัญหา ความคิดสร้างสรรค์ และการเรียนรู้ผ่านการปฏิบัติของนักเรียนประถมศึกษา",
  "เพื่อสร้างเจตคติที่ดีต่อวิทยาศาสตร์ เทคโนโลยี วิศวกรรมศาสตร์ และคณิตศาสตร์ และสร้างแรงบันดาลใจในการศึกษาต่อระดับมัธยมศึกษา",
  "เพื่อพัฒนาภาวะผู้นำ การสื่อสาร การทำงานเป็นทีม และจิตสาธารณะของนักเรียนจิตอาสา",
  "เพื่อสร้างเครือข่ายความร่วมมือทางวิชาการระหว่างโรงเรียน",
] as const;

export const PROJECT_KPIS = [
  { metric: "นักเรียนประถมเข้าร่วมครบ 3 ฐาน/กิจกรรม", target: "ไม่น้อยกว่าร้อยละ 90", tool: "Smart Passport / เช็กรายชื่อ" },
  { metric: "นักเรียนบอกสิ่งที่เรียนรู้ได้อย่างน้อย 1 เรื่อง", target: "ไม่น้อยกว่าร้อยละ 80", tool: "คำถามสะท้อนผลสั้น ๆ" },
  { metric: "ความพึงพอใจระดับดีขึ้นไป (≥ 4 จาก 5)", target: "ไม่น้อยกว่าร้อยละ 85", tool: "แบบประเมินโครงการ" },
  { metric: "นักเรียนจิตอาสามีส่วนร่วมเตรียมและดำเนินงาน", target: "ร้อยละ 100", tool: "บันทึกกิจกรรม/แบบสะท้อนผล" },
] as const;

export interface EvaluationQuestion {
  key: `q${"01" | "02" | "03" | "04" | "05" | "06" | "07" | "08" | "09" | "10" | "11" | "12" | "13" | "14" | "15"}`;
  number: number;
  dimensionId: number;
  text: string;
}

export interface EvaluationDimension {
  id: number;
  title: string;
  shortTitle: string;
}

export const EVALUATION_DIMENSIONS: EvaluationDimension[] = [
  { id: 1, title: "ด้านที่ 1 การวางแผนและการประชาสัมพันธ์โครงการ", shortTitle: "การวางแผนและประชาสัมพันธ์" },
  { id: 2, title: "ด้านที่ 2 การจัดเตรียมวัสดุอุปกรณ์และสถานที่", shortTitle: "การจัดเตรียมและสถานที่" },
  { id: 3, title: "ด้านที่ 3 รูปแบบกิจกรรมและการถ่ายทอดความรู้ 3 ฐาน", shortTitle: "รูปแบบกิจกรรม 3 ฐาน" },
  { id: 4, title: "ด้านที่ 4 ทักษะและประโยชน์ที่นักเรียนจิตอาสาได้รับ", shortTitle: "ทักษะและประโยชน์ที่ได้รับ" },
  { id: 5, title: "ด้านที่ 5 ความพึงพอใจและการบรรลุวัตถุประสงค์ในภาพรวม", shortTitle: "ความพึงพอใจภาพรวม" },
];

export const EVALUATION_QUESTIONS: EvaluationQuestion[] = [
  { key: "q01", number: 1, dimensionId: 1, text: "ความชัดเจนของวัตถุประสงค์และเป้าหมายโครงการ" },
  { key: "q02", number: 2, dimensionId: 1, text: "ความชัดเจนของคู่มือการดำเนินงาน กำหนดการ และบทบาทหน้าที่" },
  { key: "q03", number: 3, dimensionId: 1, text: "การประสานงานและการสื่อสารภายในทีมและโรงเรียนเครือข่าย" },
  { key: "q04", number: 4, dimensionId: 2, text: "ความเพียงพอและความพร้อมของวัสดุอุปกรณ์ประจำฐานกิจกรรม" },
  { key: "q05", number: 5, dimensionId: 2, text: "ความเหมาะสมของเวลาในการจัดเตรียมและซักซ้อมก่อนวันงาน" },
  { key: "q06", number: 6, dimensionId: 2, text: "ความเหมาะสมของสถานที่และความปลอดภัยในการจัดกิจกรรม" },
  { key: "q07", number: 7, dimensionId: 3, text: "ความเหมาะสมของรูปแบบเวียนฐาน 3 ฐานและกิจกรรม Active Learning" },
  { key: "q08", number: 8, dimensionId: 3, text: "ความเหมาะสมของระยะเวลา 25 นาทีต่อฐานและการหมุนเวียนกลุ่ม" },
  { key: "q09", number: 9, dimensionId: 3, text: "ความน่าสนใจและการมีส่วนร่วมของนักเรียนประถมในแต่ละฐาน" },
  { key: "q10", number: 10, dimensionId: 4, text: "ได้นำความรู้ด้านวิทยาศาสตร์ คณิตศาสตร์ และเทคโนโลยีไปประยุกต์ใช้จริง" },
  { key: "q11", number: 11, dimensionId: 4, text: "ได้พัฒนาทักษะการสื่อสาร การอธิบาย และภาวะผู้นำ" },
  { key: "q12", number: 12, dimensionId: 4, text: "ได้ฝึกการทำงานเป็นทีม ความรับผิดชอบ และการแก้ปัญหาเฉพาะหน้า" },
  { key: "q13", number: 13, dimensionId: 4, text: "เกิดความภาคภูมิใจและจิตสาธารณะในการทำประโยชน์เพื่อชุมชน" },
  { key: "q14", number: 14, dimensionId: 5, text: "ความพึงพอใจโดยรวมต่อการจัดโครงการ SBY Smart Camp 2026" },
  { key: "q15", number: 15, dimensionId: 5, text: "โครงการบรรลุวัตถุประสงค์และควรจัดต่อเนื่องในปีการศึกษาถัดไป" },
];

export const RATING_LABELS: Record<number, string> = {
  5: "มากที่สุด",
  4: "มาก",
  3: "ปานกลาง",
  2: "น้อย",
  1: "น้อยที่สุด",
};

export const R2_FREE_TIER_LIMIT_BYTES = 10 * 1024 * 1024 * 1024; // 10 GB
export const R2_DEFAULT_SOFT_LIMIT_BYTES = 8 * 1024 * 1024 * 1024; // 8 GB safety cap (8.5 GB allowed)
export const MAX_PHOTO_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_DOCUMENT_BYTES = 25 * 1024 * 1024; // 25 MB
export const DEFAULT_MAX_PHOTOS_PER_STUDENT = 6;
export const DEFAULT_MAX_VIDEO_BYTES_PER_STUDENT = 20 * 1024 * 1024; // 20 MB
