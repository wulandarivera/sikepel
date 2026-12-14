"use client";
import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useRef,
} from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  FileText,
  Users,
  FolderOpen,
  Files,
  Building2,
  UserRound,
  Settings,
  ChartNoAxesCombined,
  History,
  Menu,
  MapPin,
  ChevronRight,
  X,
  Check,
  ShieldCheck,
} from "lucide-react";
import { useData, Loading, Alert, send, Empty } from "./common";
import { roleLabels, type User, type Row } from "@/lib/types";
import { Dashboard, Reports } from "./dashboard";
import { Residents } from "./residents";
import { Service, Archive } from "./service";
import {
  AdminPage,
  Templates,
  AuditPage,
  Profile,
  SettingsPage,
} from "./administration";
import { Button } from "./ui/button";
import { SidebarUser } from "./shell-parts";
type Context = {
  user: User;
  villages: Row[];
  village?: Row;
  types: Row[];
  officials: Row[];
  reload: () => void;
  notify: (s: string) => void;
};
const AppContext = createContext<Context>(null!);
export const useApp = () => useContext(AppContext);
const all = ["SUPER_ADMIN", "ADMIN", "OPERATOR", "PIMPINAN"];
const nav = [
  { href: "dashboard", label: "Dashboard", icon: LayoutDashboard, roles: all },
  {
    href: "pelayanan/baru/jenis-surat",
    label: "Pelayanan Surat",
    icon: FileText,
    roles: ["SUPER_ADMIN", "ADMIN", "OPERATOR"],
  },
  {
    href: "penduduk",
    label: "Data Penduduk",
    icon: Users,
    roles: ["SUPER_ADMIN", "ADMIN", "OPERATOR"],
  },
  { href: "arsip", label: "Arsip Surat", icon: FolderOpen, roles: all },
  {
    href: "template",
    label: "Template Global",
    icon: Files,
    roles: ["SUPER_ADMIN"],
  },
  {
    href: "jenis-surat",
    label: "Jenis Surat",
    icon: FileText,
    roles: ["SUPER_ADMIN"],
  },
  {
    href: "kelurahan",
    label: "Kelurahan",
    icon: Building2,
    roles: ["SUPER_ADMIN", "ADMIN"],
  },
  {
    href: "pejabat",
    label: "Pejabat",
    icon: UserRound,
    roles: ["SUPER_ADMIN", "ADMIN"],
  },
  {
    href: "pengguna",
    label: "Pengguna",
    icon: Users,
    roles: ["SUPER_ADMIN", "ADMIN"],
  },
  {
    href: "audit",
    label: "Audit Log",
    icon: History,
    roles: ["SUPER_ADMIN", "ADMIN"],
  },
  {
    href: "laporan",
    label: "Laporan",
    icon: ChartNoAxesCombined,
    roles: ["SUPER_ADMIN", "ADMIN", "PIMPINAN"],
  },
  {
    href: "pengaturan",
    label: "Pengaturan",
    icon: Settings,
    roles: ["SUPER_ADMIN"],
  },
  { href: "profil", label: "Profil Saya", icon: UserRound, roles: all },
];
export function Workspace() {
  const path = usePathname(),
    router = useRouter(),
    { data, error, reload } = useData("bootstrap"),
    [menu, setMenu] = useState(false),
    [message, setMessage] = useState("");
  const notify = useCallback((s: string) => setMessage(s), []);
  useEffect(() => {
    if (message) {
      const t = setTimeout(() => setMessage(""), 4500);
      return () => clearTimeout(t);
    }
  }, [message]);
  useEffect(() => setMenu(false), [path]);
  // Mobile drawer focus: opening moves focus to Tutup navigasi, Escape
  // closes, and closing returns focus to Buka navigasi when focus was in the
  // drawer (it would otherwise fall to <body> once the drawer is hidden).
  const menuButton = useRef<HTMLButtonElement>(null),
    closeButton = useRef<HTMLButtonElement>(null),
    sidebarRef = useRef<HTMLElement>(null),
    wasOpen = useRef(false);
  useEffect(() => {
    if (menu) {
      wasOpen.current = true;
      closeButton.current?.focus();
      const onKey = (e: KeyboardEvent) => {
        if (e.defaultPrevented) return;
        if (e.key === "Escape") setMenu(false);
      };
      document.addEventListener("keydown", onKey);
      return () => document.removeEventListener("keydown", onKey);
    }
    if (wasOpen.current) {
      wasOpen.current = false;
      const active = document.activeElement;
      if (!active || active === document.body || sidebarRef.current?.contains(active))
        menuButton.current?.focus();
    }
  }, [menu]);
  // The drawer only exists below 980px; leaving that width closes it so the
  // inert page behind it is restored.
  useEffect(() => {
    const wide = window.matchMedia("(min-width: 981px)");
    const onChange = () => wide.matches && setMenu(false);
    wide.addEventListener("change", onChange);
    return () => wide.removeEventListener("change", onChange);
  }, []);
  if (error)
    return (
      <div className="error-page">
        <div className="error-panel">
          <Alert kind="error">{error}</Alert>
          <Button onClick={reload}>Coba Lagi</Button>
        </div>
      </div>
    );
  if (!data) return <Loading />;
  const user = data.user as User,
    village = data.villages.find((v: Row) => v.id === user.village_id);
  const segment = path.split("/")[2] || "dashboard";
  const allowed = nav
    .find((n) => n.href.split("/")[0] === segment)
    ?.roles.includes(user.role);
  const needsVillage = ["pelayanan", "penduduk", "arsip", "pejabat"].includes(
    segment,
  );
  const scopeMissing = needsVillage && !village;
  const context: Context = {
    user,
    villages: data.villages,
    village,
    types: data.types,
    officials: data.officials,
    reload,
    notify,
  };
  async function logout() {
    try {
      await send("logout");
      router.push("/login");
      router.refresh();
    } catch (e) {
      notify(e instanceof Error ? e.message : "Gagal keluar.");
    }
  }
  return (
    <AppContext.Provider value={context}>
      <div className="app-shell">
        <div
          className={`mobile-shade ${menu ? "open" : ""}`}
          onClick={() => setMenu(false)}
        />
        <aside
          id="app-sidebar"
          ref={sidebarRef}
          className={`sidebar ${menu ? "open" : ""}`}
        >
          <button
            ref={closeButton}
            className="mobile-close"
            aria-label="Tutup navigasi"
            onClick={() => setMenu(false)}
          >
            <X />
          </button>
          <Link
            href="/app/dashboard"
            className="sidebar-brand"
            aria-label="SIKEPEL — Dashboard"
          >
            <Image
              src="/assets/icon.webp"
              width={44}
              height={44}
              alt=""
              priority
            />
            <span className="sidebar-brand-text">
              <span className="sidebar-wordmark">
                SIKE<span>PEL</span>
              </span>
              <small>Pelayanan Kelurahan</small>
            </span>
          </Link>
          <nav aria-label="Navigasi utama">
            {nav
              .filter((n) => n.roles.includes(user.role))
              .map((n, i) => (
                <div key={n.href}>
                  {i === 0 && (
                    <div className="nav-section-label">Menu utama</div>
                  )}
                  {n.href === "template" && (
                    <div className="nav-section-label">Administrasi</div>
                  )}
                  <Link
                    href={"/app/" + n.href}
                    className={`nav-link ${segment === n.href.split("/")[0] ? "active" : ""}`}
                    aria-current={
                      segment === n.href.split("/")[0] ? "page" : undefined
                    }
                  >
                    <n.icon />
                    <span>
                      {n.href === "kelurahan" && user.role === "ADMIN"
                        ? "Profil Kelurahan"
                        : n.label}
                    </span>
                    {n.href.startsWith("pelayanan") && (
                      <ChevronRight className="nav-chevron" />
                    )}
                  </Link>
                </div>
              ))}
          </nav>
          <SidebarUser
            name={user.name}
            roleLabel={roleLabels[user.role]}
            onLogout={logout}
          />
        </aside>
        <div className="app-main" inert={menu}>
          <header className="topbar">
            <button
              ref={menuButton}
              className="topbar-menu"
              onClick={() => setMenu(!menu)}
              aria-label="Buka navigasi"
              aria-expanded={menu}
              aria-controls="app-sidebar"
            >
              <Menu size={22} />
            </button>
            <div className="topbar-title">
              <b>
                Pemerintah{" "}
                {village?.city || data.settings?.city || "Kota Sejahtera"}
              </b>
            </div>
            <div className="tenant-chip">
              <MapPin size={17} />
              {user.role === "SUPER_ADMIN" ? (
                <select
                  aria-label="Lingkup kelurahan"
                  value={user.village_id || ""}
                  onChange={async (e) => {
                    try {
                      await send("scope", {
                        village_id: e.target.value || null,
                      });
                      reload();
                      router.refresh();
                    } catch (e) {
                      notify((e as Error).message);
                    }
                  }}
                >
                  <option value="">Seluruh Kecamatan</option>
                  {data.villages.map((v: Row) => (
                    <option key={v.id} value={v.id}>
                      {v.name}
                    </option>
                  ))}
                </select>
              ) : (
                <span>Kelurahan {village?.name}</span>
              )}
            </div>
          </header>
          <main className="content" key={user.village_id || "all"}>
            {!allowed ? (
              <Empty
                title="Anda tidak memiliki akses ke halaman ini"
                description="Pilih menu yang tersedia untuk peran Anda."
                action={
                  <Button asChild>
                    <Link href="/app/dashboard">Kembali ke Dashboard</Link>
                  </Button>
                }
              />
            ) : scopeMissing ? (
              <Empty
                title="Pilih lingkup kelurahan"
                description="Gunakan pilihan kelurahan di bagian atas untuk membuka data pelayanan."
              />
            ) : (
              <>
                {segment === "dashboard" && <Dashboard />}
                {segment === "penduduk" && <Residents />}
                {segment === "pelayanan" && <Service />}
                {segment === "arsip" && <Archive />}
                {segment === "template" && <Templates />}
                {["kelurahan", "pejabat", "pengguna", "jenis-surat"].includes(
                  segment,
                ) && <AdminPage kind={segment} />}{" "}
                {segment === "audit" && <AuditPage />}
                {segment === "laporan" && <Reports />}
                {segment === "profil" && <Profile />}
                {segment === "pengaturan" && <SettingsPage />}
              </>
            )}
            <footer className="content-footer">
              <span>
                © {new Date().getFullYear()} SIKEPEL · Sistem Informasi
                Pelayanan Kelurahan
              </span>
              <span className="row">
                <ShieldCheck size={12} />{" "}
                {data.local
                  ? "Lingkungan lokal · Data contoh"
                  : "Pelayanan terintegrasi"}
              </span>
            </footer>
          </main>
        </div>
        {message && (
          <div className="notification" role="status">
            <Check size={19} />
            {message}
            <button
              onClick={() => setMessage("")}
              className="text-button"
              aria-label="Tutup pemberitahuan"
            >
              <X size={16} />
            </button>
          </div>
        )}
      </div>
    </AppContext.Provider>
  );
}
