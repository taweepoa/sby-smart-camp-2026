import { useEffect, useState } from "react";
import { AuthProvider } from "./contexts/AuthContext";
import { Navbar, type PageRoute } from "./components/Navbar";
import { LoginModal } from "./components/LoginModal";
import { StudentBindModal } from "./components/StudentBindModal";
import { HomePage } from "./pages/HomePage";
import { StudentRecordPage } from "./pages/StudentRecordPage";
import { EvaluationPage } from "./pages/EvaluationPage";
import { DashboardPage } from "./pages/DashboardPage";
import { AdminPage } from "./pages/AdminPage";

function getInitialPage(): PageRoute {
  const hash = window.location.hash.replace("#", "").toLowerCase();
  if (hash === "record" || hash === "evaluate" || hash === "dashboard" || hash === "admin") {
    return hash;
  }
  return "home";
}

function AppShell() {
  const [activePage, setActivePage] = useState<PageRoute>(getInitialPage);

  useEffect(() => {
    const onHash = () => setActivePage(getInitialPage());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  const navigate = (page: PageRoute) => {
    setActivePage(page);
    window.history.replaceState({}, "", page === "home" ? window.location.pathname : `#${page}`);
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Navbar activePage={activePage} onNavigate={navigate} />

      <main className="flex-1">
        {activePage === "home" && <HomePage onNavigate={navigate} />}
        {activePage === "record" && <StudentRecordPage />}
        {activePage === "evaluate" && <EvaluationPage />}
        {activePage === "dashboard" && <DashboardPage />}
        {activePage === "admin" && <AdminPage />}
      </main>

      <footer className="border-t border-slate-200 bg-white py-6 text-center text-xs text-slate-500 no-print">
        <p className="font-semibold text-slate-700">
          โครงการ SBY Smart Camp 2026 : ปันสุข สนุกคิด พิชิตการเรียนรู้
        </p>
        <p className="mt-1">
          กลุ่มงานห้องเรียนพิเศษและโครงการพิเศษ (SMTE, STEM, Gifted Math) ฝ่ายบริหารวิชาการ โรงเรียนส่วนบุญโญปถัมภ์ ลำพูน
        </p>
        <p className="mt-1 text-slate-400">
          ผู้ประสานงาน: นายทวีป นวคุณานนท์ · โทรศัพท์ 081-531-2277 · taweep@sby.ac.th
        </p>
      </footer>

      <LoginModal />
      <StudentBindModal />
    </div>
  );
}

export function App() {
  return (
    <AuthProvider>
      <AppShell />
    </AuthProvider>
  );
}

export default App;
