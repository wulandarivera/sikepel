import {
  FileText,
  Users,
  Briefcase,
  Building2,
  Home,
  Heart,
  UserCheck,
  Contact,
  Truck,
  Coins,
} from "lucide-react";

export const serviceIcons: Record<string, any> = {
  domisili: Home,
  "tidak-mampu": Users,
  usaha: Briefcase,
  penghasilan: Coins,
  "belum-memiliki-rumah": Building2,
  "belum-menikah": UserCheck,
  "suami-istri": Users,
  pindah: Truck,
  ktp: Contact,
  nikah: Heart,
  umum: FileText,
};

export const serviceColors: Record<string, string> = {
  domisili: "blue",
  "tidak-mampu": "green",
  usaha: "green",
  penghasilan: "orange",
  "belum-memiliki-rumah": "purple",
  "belum-menikah": "orange",
  "suami-istri": "pink",
  pindah: "pink",
  ktp: "blue",
  nikah: "pink",
  umum: "blue",
};

// Category pill palette: kependudukan blue, sosial green, usaha amber, the rest grey.
export function categoryTone(category: string) {
  const key = category.toLowerCase();
  if (key.includes("kependudukan")) return "kependudukan";
  if (key.includes("sosial")) return "sosial";
  if (key.includes("usaha")) return "usaha";
  return "lainnya";
}

export type ServiceStat = {
  id: string;
  slug: string;
  name: string;
  code?: string | null;
  category?: string | null;
  count: number | string;
};

export function ServiceStatCard({ service }: { service: ServiceStat }) {
  const Icon = serviceIcons[service.slug] || FileText;
  const color = serviceColors[service.slug] || "blue";
  const count = Number(service.count) || 0;
  const category = service.category || "Pelayanan";
  const cleanName = service.name.replace("Surat Keterangan ", "Keterangan ");
  return (
    <div
      className={`card service-stat-card ${count > 0 ? "has-count" : "zero-count"}`}
    >
      <div className={`service-stat-icon pill-${color}`} aria-hidden="true">
        <Icon size={21} />
      </div>
      <div className="service-stat-content">
        <div className="service-stat-header">
          <span className="service-stat-code">{service.code || "SURAT"}</span>
          <span
            className={`service-stat-category service-cat-${categoryTone(category)}`}
          >
            {category}
          </span>
        </div>
        <div className="service-stat-title" title={service.name}>
          {cleanName}
        </div>
        <div className="service-stat-value">
          {count.toLocaleString("id-ID")}
        </div>
        <div className="service-stat-note">
          {count > 0 ? (
            <span className="service-stat-ok">{count} surat terbit</span>
          ) : (
            <span>Belum ada surat</span>
          )}
        </div>
      </div>
    </div>
  );
}
