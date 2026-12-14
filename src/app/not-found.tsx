import Link from "next/link";
import { FileQuestion } from "lucide-react";
export default function NotFound() {
  return (
    <main className="error-page">
      <div className="error-band">
        <div className="error-band-inner">
          <div className="eyebrow">SIKEPEL</div>
          <h1>
            Halaman tidak ditemukan
            <span aria-hidden="true" className="title-stop">
              .
            </span>
          </h1>
        </div>
      </div>
      <div className="error-panel">
        <div className="error-icon">
          <FileQuestion size={28} />
        </div>
        <p>Alamat yang dibuka tidak tersedia atau sudah dipindahkan.</p>
        <Link href="/app/dashboard" className="button">
          Kembali ke Dashboard
        </Link>
      </div>
    </main>
  );
}
