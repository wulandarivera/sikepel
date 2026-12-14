import React from "react";
import { requirementDetail } from "@/lib/requirements";
import { RequirementTag } from "./requirement-tag";

export function RequirementDetail({ letter }: { letter: Parameters<typeof requirementDetail>[0] }) {
  const detail = requirementDetail(letter);
  return <section className="card card-body stack section-gap requirements-detail" aria-label="Kelengkapan Berkas">
    <h2>Kelengkapan Berkas</h2>
    <p className="muted">{detail.source === "current" ? "Berdasarkan persyaratan kelurahan saat ini dan checklist draft yang tersimpan." : "Berdasarkan snapshot saat nomor surat dialokasikan; perubahan persyaratan saat ini tidak diterapkan."}</p>
    {detail.complete === null ? <p role="status">Persyaratan belum ditetapkan/tidak ada data persyaratan.</p> : <>
      <p>{detail.completed} / {detail.requirements.length} berkas lengkap. Wajib: {detail.mandatoryCompleted} / {detail.mandatoryTotal} lengkap.</p>
      <p role="status"><span className={`pill ${detail.complete ? "pill-green" : "pill-orange"}`}>{detail.complete ? "Seluruh persyaratan wajib sudah lengkap" : "Persyaratan wajib belum lengkap"}</span></p>
      {detail.missing.length > 0 && <div className="stack"><h3>Berkas yang belum lengkap</h3><ul className="requirements-missing-list">{detail.missing.map(r => <li key={r.id}><span className="requirement-label">{r.label}</span> <RequirementTag mandatory={r.mandatory} /></li>)}</ul></div>}
    </>}
  </section>;
}
