import { useState } from "react";
import {
  BookOpen,
  ClipboardEdit,
  ClipboardCheck,
  Award,
  BarChart3,
  Shield,
  LogIn,
  LogOut,
  Menu,
  X,
} from "lucide-react";
import { useAuth } from "../contexts/AuthContext";

export type PageRoute = "home" | "record" | "evaluate" | "certificate" | "dashboard" | "admin";

interface NavbarProps {
  activePage: PageRoute;
  onNavigate: (page: PageRoute) => void;
}

export function Navbar({ activePage, onNavigate }: NavbarProps) {
  const { user, openLoginModal, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems: Array<{ id: PageRoute; label: string; icon: typeof BookOpen; adminOnly?: boolean }> = [
    { id: "home", label: "ศูนย์ข้อมูลโครงการ", icon: BookOpen },
    { id: "record", label: "บันทึกกิจกรรม", icon: ClipboardEdit },
    { id: "evaluate", label: "ประเมินโครงการ", icon: ClipboardCheck },
    { id: "certificate", label: "เกียรติบัตร", icon: Award },
    { id: "dashboard", label: "แดชบอร์ดสรุปผล", icon: BarChart3 },
    { id: "admin", label: "ผู้ดูแลระบบ", icon: Shield, adminOnly: true },
  ];

  const visibleItems = navItems.filter((item) => !item.adminOnly || user?.isAdmin);

  const handleNav = (id: PageRoute) => {
    onNavigate(id);
    setMobileOpen(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur-md no-print">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <button onClick={() => handleNav("home")} className="flex items-center gap-2.5 text-left group">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white p-1 border border-slate-200 shadow-sm group-hover:scale-105 transition">
            <img
              src="/images/school-logo.png"
              alt="ตราโรงเรียนส่วนบุญโญปถัมภ์ ลำพูน"
              className="h-full w-full object-contain"
            />
          </div>
          <div>
            <p className="text-sm font-bold leading-tight text-blue-950">SBY Smart Camp 2026</p>
            <p className="text-[11px] font-medium text-slate-500">โรงเรียนส่วนบุญโญปถัมภ์ ลำพูน</p>
          </div>
        </button>

        {/* Desktop Nav */}
        <nav className="hidden lg:flex items-center gap-1">
          {visibleItems.map((item) => {
            const Icon = item.icon;
            const active = activePage === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleNav(item.id)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-medium transition ${
                  active
                    ? "bg-blue-900 text-white shadow-sm"
                    : "text-slate-600 hover:bg-slate-100 hover:text-blue-950"
                }`}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="hidden lg:flex items-center gap-2.5">
          {user ? (
            <div className="flex items-center gap-2.5">
              <div className="text-right">
                <p className="text-xs font-semibold text-slate-900 leading-tight">
                  {user.student
                    ? `${user.student.prefix}${user.student.first_name} ${user.student.last_name}`
                    : user.name}
                </p>
                <p className="text-[11px] text-slate-500">
                  {user.isAdmin
                    ? user.isSuperAdmin
                      ? "Super Admin"
                      : "ผู้ดูแลระบบ"
                    : user.student
                    ? `${user.student.grade}/${user.student.room} · ${user.student.program}`
                    : user.email}
                </p>
              </div>
              <button
                onClick={() => void logout()}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 transition"
                title="ออกจากระบบ"
              >
                <LogOut className="h-3.5 w-3.5" />
                ออก
              </button>
            </div>
          ) : (
            <button
              onClick={openLoginModal}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-900 to-indigo-700 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:from-blue-800 hover:to-indigo-600 transition"
            >
              <LogIn className="h-4 w-4" />
              เข้าสู่ระบบ @sby.ac.th
            </button>
          )}
        </div>

        {/* Mobile menu button */}
        <button
          onClick={() => setMobileOpen((v) => !v)}
          className="rounded-xl p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
          aria-label="เปิดเมนู"
        >
          {mobileOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </div>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="border-t border-slate-200 bg-white px-4 py-3 lg:hidden space-y-1.5 shadow-lg">
          {visibleItems.map((item) => {
            const Icon = item.icon;
            const active = activePage === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleNav(item.id)}
                className={`flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                  active ? "bg-blue-900 text-white" : "text-slate-700 hover:bg-slate-100"
                }`}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </button>
            );
          })}
          <div className="border-t border-slate-100 pt-2.5 mt-2.5">
            {user ? (
              <div className="flex items-center justify-between px-2">
                <div>
                  <p className="text-xs font-semibold text-slate-900">{user.name}</p>
                  <p className="text-[11px] text-slate-500">{user.email}</p>
                </div>
                <button
                  onClick={() => {
                    setMobileOpen(false);
                    void logout();
                  }}
                  className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-700"
                >
                  ออกจากระบบ
                </button>
              </div>
            ) : (
              <button
                onClick={() => {
                  setMobileOpen(false);
                  openLoginModal();
                }}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-900 px-4 py-2.5 text-sm font-semibold text-white"
              >
                <LogIn className="h-4 w-4" />
                เข้าสู่ระบบ @sby.ac.th
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
