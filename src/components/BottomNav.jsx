import { logoutUser } from "../utils/logoutUser";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Home, Users, Clock, Settings, LogOut, DollarSign, ArrowUpRight, ArrowDownRight, WalletCards, School, BookOpen, ClipboardList, CalendarDays, ChartNoAxesColumnIncreasing } from "lucide-react";
import { getRoleLandingPath, normalizeRole } from "../utils/roleAccess";

const lmsTabs = {
  admin: [
    { label: "Beranda", path: "/dashboard-creativa", aliases: ["/lms/dashboard"], icon: Home },
    { label: "Kelas", path: "/lms/classes", aliases: ["/lms/kelas", "/lms/enrollment"], icon: School },
    { label: "Siswa", path: "/lms/siswa", aliases: ["/lpk-intensif"], icon: Users },
    { label: "Nilai", path: "/lms/nilai-siswa", aliases: ["/lms/gradebook"], icon: ChartNoAxesColumnIncreasing },
  ],
  sensei: [
    { label: "Beranda", path: "/dashboard-sensei", icon: Home },
    { label: "Agenda", path: "/sensei/agenda", icon: CalendarDays },
    { label: "Tugas", path: "/sensei/tugas", icon: ClipboardList },
    { label: "Nilai", path: "/sensei/nilai-siswa", icon: ChartNoAxesColumnIncreasing },
  ],
  siswa: [
    { label: "Beranda", path: "/dashboard-siswa-intensif", icon: Home },
    { label: "Kelas", path: "/lms/kelas-saya", icon: School },
    { label: "Materi", path: "/lms/materi", icon: BookOpen },
    { label: "Nilai", path: "/lms/nilai", icon: ChartNoAxesColumnIncreasing },
  ],
};

export default function BottomNav({ appearance, onOpenMenu }) {
  const navigate = useNavigate();
  const location = useLocation();

  let user = null;
  try { user = JSON.parse(localStorage.getItem("user") || "null"); } catch { user = null; }

  if (appearance === "lms") {
    const role = normalizeRole(user?.role_name);
    const landing = getRoleLandingPath(role);
    const tabs = landing === "/dashboard-sensei"
      ? lmsTabs.sensei
      : landing === "/dashboard-siswa-intensif" ? lmsTabs.siswa : lmsTabs.admin;

    return (
      <nav aria-label="Navigasi cepat LMS" className="z-20 shrink-0 border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] lg:hidden">
        <div className="mx-auto grid max-w-lg grid-cols-4 gap-1 px-2 py-1.5">
          {tabs.map(({ label, path, aliases = [], icon: Icon }) => {
            const isActive = [path, ...aliases].includes(location.pathname);
            return (
              <Link
                key={path}
                to={path}
                aria-current={isActive ? "page" : undefined}
                className={`flex min-h-[52px] flex-col items-center justify-center gap-0.5 rounded-xl text-xs font-semibold ${isActive ? "bg-blue-50 text-blue-800" : "text-slate-600 hover:bg-slate-50"}`}
              >
                <Icon aria-hidden="true" className="h-5 w-5" strokeWidth={isActive ? 2.25 : 1.8} />
                {label}
              </Link>
            );
          })}
        </div>
      </nav>
    );
  }

  let dashboardPath = "/dashboard";
  if (user) {
    const role = normalizeRole(user.role_name);
    if (role === "sensei" || role === "sensei_intensif" || user.is_sensei === true) {
      dashboardPath = "/dashboard-sensei";
    } else if (role === "peserta_intensif" || role === "siswa") {
      dashboardPath = "/dashboard-siswa-intensif";
    } else if (role === "admin_lms" || role === "lms_admin" || role === "lpk") {
      dashboardPath = "/dashboard-creativa";
    } else if (role === "finance") {
      dashboardPath = "/dashboard-finance";
    } else if (["hr", "hrd", "manager", "ga"].includes(role)) {
      dashboardPath = getRoleLandingPath(role);
    }
  }

  let navItems = [
    { label: "Absensi", path: "/attendance", icon: Clock },
    { label: "Dashboard", path: dashboardPath, icon: Home },
    { label: "Pengaturan", path: "/settings", icon: Settings },
    { label: "Keluar", path: "/login", icon: LogOut, isLogout: true },
  ];

  if (user) {
    const role = normalizeRole(user.role_name);
    if (role === "finance") {
      navItems = [
        { label: "Dashboard", path: "/dashboard-finance", icon: Home },
        { label: "Pemasukan", path: "/transaksi-pemasukan", icon: ArrowUpRight },
        { label: "Pengeluaran", path: "/transaksi-pengeluaran", icon: ArrowDownRight },
        { label: "Keluar", path: "/login", icon: LogOut, isLogout: true },
      ];
    } else if (role === "employee" || role === "karyawan" || role === "staff") {
      navItems = [
        { label: "Dashboard", path: "/menu-karyawan", icon: Home },
        { label: "Absensi", path: "/attendance", icon: Clock },
        { label: "Profil", path: "/account-settings", icon: Users },
        { label: "Keluar", path: "/login", icon: LogOut, isLogout: true },
      ];
    }
  }

  return (
    <nav aria-label="Mobile Navigation" className="fixed bottom-0 left-0 right-0 z-40 w-full md:hidden">
      <div className="bg-white/95 backdrop-blur-md border-t border-slate-200/80 shadow-[0_-4px_20px_rgba(0,0,0,0.04)] px-2 pt-2 pb-5 flex items-center justify-around">
        {navItems.map((item) => {
          const isActive = !item.isMenuBtn && (location.pathname === item.path || location.pathname.startsWith(item.path + "/"));
          const Icon = item.icon;

          return (
            <button
              key={item.label}
              aria-current={isActive ? "page" : undefined}
              onClick={() => {
                if (item.isLogout) {
                  logoutUser();
                  navigate("/login");
                } else if (item.isMenuBtn) {
                  onOpenMenu?.();
                } else {
                  navigate(item.path);
                }
              }}
              className="flex flex-col items-center gap-1.5 group transition-all relative flex-1 py-1"
            >
              <div className={`relative flex items-center justify-center w-11 h-11 rounded-2xl transition-all ${isActive
                  ? "bg-navy-900 text-white shadow-lg shadow-navy-900/30"
                  : "text-slate-400 hover:text-navy-900 hover:bg-slate-50"
                }`}>
                <Icon
                  className="w-5 h-5 transition-transform group-hover:scale-105"
                  strokeWidth={isActive ? 2.5 : 2}
                />
              </div>
              <span className={`text-[10px] font-semibold tracking-wide ${isActive ? "text-navy-900" : "text-slate-400"
                }`}>{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
