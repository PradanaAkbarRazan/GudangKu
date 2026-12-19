"use client";

export default function KatalogError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <section role="alert" className="rounded-xl border border-red-200 bg-white p-5">
      <h2 className="font-semibold text-red-800">Katalog tidak dapat ditampilkan.</h2>
      <p className="mt-2 text-sm text-slate-600">Terjadi kendala saat memuat data. Silakan coba lagi.</p>
      <button type="button" onClick={() => reset()} className="mt-4 rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white">Coba lagi</button>
    </section>
  );
}
