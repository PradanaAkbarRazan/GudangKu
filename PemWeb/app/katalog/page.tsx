import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import KartuCuaca from "@/components/KartuCuaca";
import { daftarKatalogPublik } from "@/lib/layanan/katalog";

export const metadata: Metadata = { title: "Katalog Publik" };

async function KatalogIsi() {
  // The product database is supplied at runtime by the isolated deployment.
  await connection();
  const { produk, diambilPada } = await daftarKatalogPublik();
  const pukul = new Date(diambilPada).toLocaleTimeString("id-ID", {
    timeZone: "Asia/Jakarta",
  });

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-3xl font-bold tracking-tight">Katalog Produk</h1>
        <p className="mt-2 text-sm text-slate-600">Produk yang tersedia di GudangKu.</p>
        <p className="mt-1 text-xs text-slate-500">Data diambil pukul {pukul} WIB</p>
      </header>

      <Suspense fallback={<p role="status" className="rounded-xl border bg-white p-4 text-sm text-slate-600">Memuat informasi cuaca...</p>}>
        <KartuCuaca />
      </Suspense>

      <section aria-labelledby="katalog-heading" className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 id="katalog-heading" className="mb-4 text-lg font-semibold">Daftar Produk</h2>
        {produk.length === 0 ? (
          <p className="text-sm text-slate-600">Belum ada produk yang tersedia.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-left text-sm">
              <thead className="bg-slate-50 text-slate-600">
                <tr><th className="px-4 py-3">Nama</th><th className="px-4 py-3">Kategori</th><th className="px-4 py-3">Stok</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {produk.map((item) => (
                  <tr key={item.id}>
                    <td className="px-4 py-3 font-medium">{item.nama}</td>
                    <td className="px-4 py-3">{item.kategori}</td>
                    <td className="px-4 py-3">{item.stok} {item.satuan}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

export default function KatalogPage() {
  return (
    <Suspense fallback={<p role="status" className="rounded-xl border bg-white p-4 text-sm text-slate-600">Memuat katalog...</p>}>
      <KatalogIsi />
    </Suspense>
  );
}
