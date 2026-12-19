import { ambilCuaca } from "@/lib/eksternal/cuaca";
import { connection } from "next/server";

export default async function KartuCuaca() {
  await connection();
  const cuaca = await ambilCuaca();

  if (!cuaca) {
    return (
      <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
        Informasi cuaca sedang tidak tersedia. Daftar produk tetap dapat digunakan.
      </p>
    );
  }

  return (
    <aside aria-label="Cuaca area GudangKu" className="rounded-xl border border-sky-200 bg-sky-50 p-4">
      <h2 className="font-semibold text-sky-950">Cuaca area GudangKu</h2>
      <p className="mt-1 text-2xl font-bold text-sky-900">{cuaca.suhuC}°C</p>
      <p className="mt-1 text-sm text-sky-800">Data Open-Meteo untuk konteks penyimpanan dan pengiriman pukul {cuaca.waktu} WIB</p>
    </aside>
  );
}
