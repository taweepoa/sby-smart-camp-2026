import { useEffect, useState } from "react";
import { AuthProvider } from "./contexts/AuthContext";
import { Navbar, type PageRoute } from "./components/Navbar";
import { LoginModal } from "./components/LoginModal";
import { StudentBindModal } from "./components/StudentBindModal";
import { HomePage } from "./pages/HomePage";
import { StudentRecordPage } from "./pages/StudentRecordPage";
import { EvaluationPage } from "./pages/EvaluationPage";
import { CertificatePage } from "./pages/CertificatePage";
import { DashboardPage } from "./pages/DashboardPage";
import { AdminPage } from "./pages/AdminPage";

function parseHashRoute(): { page: PageRoute; verifyCode: string } {
  const raw = window.location.hash.replace(/^#/, "");
  const [routePart, queryPart] = raw.split("?");
  const route = (routePart || "").toLowerCase();
  const params = new URLSearchParams(queryPart || "");
  const verifyCode = params.get("verify") || "";

  if (route === "record" || route === "evaluate" || route === "certificate" || route === "dashboard" || route === "admin") {
    return { page: route, verifyCode };
  }
  return { page: "home", verifyCode: "" };
}

function AppShell() {
  const [routeState, setRouteState] = useState(parseHashRoute);

  useEffect(() => {
    const onHash = () => setRouteState(parseHashRoute());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  const navigate = (page: PageRoute) => {
    setRouteState({ page, verifyCode: "" });
    window.history.replaceState({}, "", page === "home" ? window.location.pathname : `#${page}`);
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Navbar activePage={routeState.page} onNavigate={navigate} />

      <main className="flex-1">
        {routeState.page === "home" && <HomePage onNavigate={navigate} />}
        {routeState.page === "record" && <StudentRecordPage onNavigate={navigate} />}
        {routeState.page === "evaluate" && <EvaluationPage onNavigate={navigate} />}
        {routeState.page === "certificate" && (
          <CertificatePage onNavigate={navigate} initialVerifyCode={routeState.verifyCode} />
        )}
        {routeState.page === "dashboard" && <DashboardPage />}
        {routeState.page === "admin" && <AdminPage />}
      </main>

      <footer className="border-t border-slate-200 bg-white py-6 text-center text-xs text-slate-500 no-print">
        <div className="mx-auto flex max-w-3xl flex-col items-center px-4">
          <img
            src="/images/school-logo.png"
            alt="ตราโรงเรียนส่วนบุญโญปถัมภ์ ลำพูน"
            className="h-12 w-auto object-contain mb-2"
          />
          <p className="font-semibold text-slate-700">
            โครงการ SBY Smart Camp 2026 : ปันสุข สนุกคิด พิชิตการเรียนรู้
          </p>
          <p className="mt-1">
            กลุ่มงานห้องเรียนพิเศษและโครงการพิเศษ (SMTE, STEM, Gifted Math) ฝ่ายบริหารวิชาการ โรงเรียนส่วนบุญโญปถัมภ์ ลำพูน
          </p>
          <p className="mt-1 text-slate-400">
            ผู้ประสานงาน: นายทวีป นวคุณานนท์ · โทรศัพท์ 081-531-2277 · taweep@sby.ac.th
          </p>
        </div>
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
