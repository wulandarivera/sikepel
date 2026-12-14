"use client";
import { TriangleAlert } from "lucide-react";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="error-page">
      <div className="error-band">
        <div className="error-band-inner">
          <div className="eyebrow">SIKEPEL</div>
          <h1>
            Halaman belum berhasil dimuat
            <span aria-hidden="true" className="title-stop">
              .
            </span>
          </h1>
        </div>
      </div>
      <div className="error-panel">
        <div className="error-icon error-icon-danger">
          <TriangleAlert size={28} />
        </div>
        <p>Periksa koneksi, lalu coba kembali.</p>
        <button className="button" onClick={reset}>
          Coba Lagi
        </button>
      </div>
    </main>
  );
}
