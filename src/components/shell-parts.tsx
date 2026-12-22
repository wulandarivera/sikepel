import Link from "next/link";
import { LogOut } from "lucide-react";

export function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0].toUpperCase())
    .join("");
}

export function SidebarUser({
  name,
  roleLabel,
  onLogout,
}: {
  name: string;
  roleLabel: string;
  onLogout: () => void;
}) {
  return (
    <div className="sidebar-account">
      <Link href="/app/profil" className="sidebar-user">
        <span className="sidebar-avatar" aria-hidden="true">
          {initials(name)}
        </span>
        <span className="sidebar-user-text">
          <b>{name}</b>
          <small>{roleLabel}</small>
        </span>
      </Link>
      <button
        type="button"
        className="sidebar-logout"
        aria-label="Keluar"
        title="Keluar"
        onClick={onLogout}
      >
        <LogOut size={18} />
      </button>
    </div>
  );
}
