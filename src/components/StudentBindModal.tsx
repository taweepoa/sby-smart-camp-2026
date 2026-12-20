import { useEffect, useState } from "react";
import { Search, UserCheck, AlertCircle } from "lucide-react";
import { apiFetch } from "../lib/api";
import { useAuth } from "../contexts/AuthContext";
import type { StudentInfo } from "../types/app";

export function StudentBindModal() {
  const { user, updateBoundStudent, logout } = useAuth();
  const [search, setSearch] = useState("");
  const [program, setProgram] = useState("all");
  const [students, setStudents] = useState<StudentInfo[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedId, setSelectedId] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!user || !user.needsBinding) return;
    let active = true;
    const load = async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (search.trim()) params.set("search", search.trim());
        if (program !== "all") params.set("program", program);
        const res = await apiFetch<{ students: StudentInfo[] }>(`/api/student/unbound-roster?${params.toString()}`);
        if (active) setStudents(res.students);
      } catch (e) {
        if (active) setError(e instanceof Error ? e.message : "โหลดรายชื่อไม่สำเร็จ");
      } finally {
        if (active) setLoading(false);
      }
    };
    const t = setTimeout(load, 200);
    return () => {
      active = false;
      clearTimeout(t);
    };
  }, [user, search, program]);

  if (!user || !user.needsBinding) return null;

  const handleBind = async () => {
    if (!selectedId) {
      setError("กรุณาเลือกชื่อของตนเองจากรายการ");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const res = await apiFetch<{ student: StudentInfo }>("/api/student/bind", {
        method: "POST",
        body: JSON.stringify({ studentId: selectedId }),
      });
      updateBoundStudent(res.student);
    } catch (e) {
      setError(e instanceof Error ? e.message : "ผูกบัญชีไม่สำเร็จ");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm no-print">
      <div className="w-full max-w-xl rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden">
        <div className="bg-gradient-to-r from-indigo-800 to-sky-700 px-6 py-4 text-white flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white p-1 shadow-sm">
            <img
              src="/images/school-logo.png"
              alt="ตราโรงเรียนส่วนบุญโญปถัมภ์ ลำพูน"
              className="h-full w-full object-contain"
            />
          </div>
          <div>
            <h2 className="text-lg font-semibold flex items-center gap-2">
              <UserCheck className="h-5 w-5 text-amber-300" />
              ยืนยันข้อมูลนักเรียนในทะเบียน
            </h2>
            <p className="text-xs text-sky-100 mt-0.5">
              บัญชี <strong>{user.email}</strong> ยังไม่ได้ผูกกับรหัสนักเรียน กรุณาเลือกชื่อของคุณ (ทำเพียงครั้งเดียว)
            </p>
          </div>
        </div>

        <div className="p-5 space-y-4">
          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-sm text-rose-800">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="ค้นหารหัสนักเรียน ชื่อ หรือนามสกุล..."
                className="w-full rounded-xl border border-slate-300 pl-9 pr-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
              />
            </div>
            <select
              value={program}
              onChange={(e) => setProgram(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="all">ทุกแผนฯ</option>
              <option value="SMTE">SMTE</option>
              <option value="STEM">STEM</option>
              <option value="GM">Gifted Math</option>
            </select>
          </div>

          <div className="max-h-64 overflow-y-auto rounded-xl border border-slate-200 divide-y divide-slate-100">
            {loading ? (
              <div className="p-6 text-center text-sm text-slate-500">กำลังค้นหา...</div>
            ) : students.length === 0 ? (
              <div className="p-6 text-center text-sm text-slate-500">
                ไม่พบรายชื่อที่ยังไม่ผูกบัญชี หากยังไม่มีชื่อของคุณในระบบ กรุณาแจ้งครูผู้ดูแลระบบนำเข้ารายชื่อนักเรียน
              </div>
            ) : (
              students.map((s) => (
                <label
                  key={s.student_id}
                  className={`flex cursor-pointer items-center justify-between px-4 py-2.5 text-sm transition ${
                    selectedId === s.student_id ? "bg-blue-50" : "hover:bg-slate-50"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <input
                      type="radio"
                      name="bindStudent"
                      checked={selectedId === s.student_id}
                      onChange={() => setSelectedId(s.student_id)}
                      className="h-4 w-4 text-blue-700"
                    />
                    <div>
                      <p className="font-medium text-slate-900">
                        {s.prefix}
                        {s.first_name} {s.last_name}
                      </p>
                      <p className="text-xs text-slate-500">
                        รหัส {s.student_id} · ชั้น {s.grade}/{s.room} ({s.program})
                      </p>
                    </div>
                  </div>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-700">
                    {s.target_school.replace("โรงเรียน", "รร.")}
                  </span>
                </label>
              ))
            )}
          </div>

          <div className="flex items-center justify-between pt-2">
            <button onClick={() => void logout()} className="text-xs text-slate-500 hover:text-slate-800 underline">
              ออกจากระบบ / เปลี่ยนบัญชี
            </button>
            <button
              disabled={!selectedId || submitting}
              onClick={handleBind}
              className="rounded-xl bg-blue-800 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-900 disabled:opacity-50 transition"
            >
              {submitting ? "กำลังผูกบัญชี..." : "ยืนยันและเข้าใช้งาน"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
