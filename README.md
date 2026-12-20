# SBY Smart Camp 2026 : ปันสุข สนุกคิด พิชิตการเรียนรู้

ศูนย์ข้อมูลดิจิทัลสำหรับกิจกรรมพัฒนาผู้เรียนระดับชั้นมัธยมศึกษาตอนปลาย ห้องเรียนพิเศษ **SMTE, STEM และ Gifted Math** โรงเรียนส่วนบุญโญปถัมภ์ ลำพูน ประจำปีการศึกษา 2569

- **Live URL (Short Domain):** https://camp.sbycom.com
- **Workers Subdomain:** https://sby-smart-camp-2026.sbyschool.workers.dev
- **Stack:** React 19 + Vite 7 + Tailwind CSS v4 + Hono + Cloudflare Workers + Static Assets + D1 + R2

## โมดูลหลัก
1. **หน้าหลัก & ศูนย์เอกสารโครงการ** — อธิบายรูปแบบกิจกรรม 3 ฐาน (SMTE / STEM / GM), ระบบ Smart Passport, ตารางหมุนเวียน A/B/C, 4 โรงเรียนเครือข่าย และเปิดดู/ดาวน์โหลดเอกสารโครงการ
2. **บันทึกกิจกรรมนักเรียน** — บันทึกการวางแผน การจัดเตรียม การเข้าร่วม ความประทับใจ แนบภาพถ่าย (บีบอัดอัตโนมัติ) / วิดีโอ พร้อมดาวน์โหลด PDF รายบุคคลและรวมเล่มรายห้อง/รายโรงเรียนเครือข่าย (สร้าง QR Code สำหรับลิงก์วิดีโออัตโนมัติ)
3. **แบบประเมินผลโครงการ** — แบบประเมิน 5 ด้าน 15 ข้อ (มาตราส่วนประมาณค่า 5 ระดับ) + ข้อเสนอแนะ
4. **เกียรติบัตรอิเล็กทรอนิกส์ (E-Certificate)** — ปลดล็อกอัตโนมัติเมื่อนักเรียนส่งบันทึกกิจกรรมและทำแบบประเมินครบทั้ง 2 ขั้นตอน พร้อมตราโรงเรียนส่วนบุญโญปถัมภ์ ลำพูน, เลขที่เกียรติบัตรอัตโนมัติ, QR Code ตรวจสอบความถูกต้อง และดาวน์โหลดเป็น PDF A4 แนวนอน หรือ PNG
5. **แดชบอร์ดสรุปผล** — กราฟวิเคราะห์ตามห้องเรียน/แผนการเรียน/โรงเรียนเครือข่าย ค่าเฉลี่ย/S.D. พร้อมดาวน์โหลดรายงานสรุปโครงการ PDF
6. **ระบบผู้ดูแลระบบ (Admin)** — จัดการรายชื่อนักเรียน (รองรับนำเข้า/ส่งออก Excel/CSV), ตรวจบันทึกนักเรียนรายบุคคล, ตั้งค่าและออกเกียรติบัตร, จัดการเอกสารโครงการ และตรวจสอบพื้นที่ R2 Free-Tier Quota Guard

## การพัฒนาบนเครื่อง (Local Development)
ต้องใช้ Node.js v22 ขึ้นไป:

```bash
npm ci
npm run test
npm run dev
```

สร้างไฟล์ `.dev.vars` (ไม่ถูกเก็บใน Git) สำหรับทดสอบบนเครื่อง:
```env
SESSION_SECRET=local-dev-session-secret-change-me
DEV_AUTH_ENABLED=true
```

## การ Deploy ผ่าน GitHub → Cloudflare Workers Builds
- **Worker Name:** `sby-smart-camp-2026`
- **Build command:** `npm run build`
- **Deploy command:** `npx wrangler deploy`
- **Node version:** `22` (กำหนดไว้ใน `.nvmrc`)

### Runtime Secrets (ตั้งค่าบน Cloudflare Dashboard เท่านั้น)
- `SESSION_SECRET`
- `GOOGLE_CLIENT_SECRET`
