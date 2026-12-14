import type { Metadata } from "next";
import PageHeader from "@/components/PageHeader";
import FormMasuk from "@/components/FormMasuk";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Masuk | GudangKu",
};

export default function HalamanMasuk() {
  return (
    <div>
      <PageHeader
        title="Masuk"
        description="Masuk ke GudangKu untuk mengelola inventori."
      />

      <section className="max-w-md rounded-xl border border-slate-200 bg-white p-5 sm:p-7">
        <FormMasuk />
        <p className="mt-4 text-sm">Belum memiliki akun? <Link className="text-blue-700 underline" href="/daftar">Daftar</Link></p>
      </section>
    </div>
  );
}
