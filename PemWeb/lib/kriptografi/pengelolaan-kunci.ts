import "server-only";

import { prisma } from "@/lib/prisma";
import { tandaTangani, type MuatanRiwayat } from "./ed25519";
import { bukaKunciPrivat } from "./enkripsi-kunci";

function kunciMaster(): Buffer {
  const value = process.env.GUDANGKU_KEY_ENCRYPTION_SECRET;
  if (!value || !/^[a-f0-9]{64}$/i.test(value)) {
    throw new Error("GUDANGKU_KEY_ENCRYPTION_SECRET harus berisi 64 digit heksadesimal.");
  }
  return Buffer.from(value, "hex");
}

export async function tandaTanganiRiwayat(data: MuatanRiwayat) {
  const key = await prisma.kunciTandaTangan.findFirst({
    where: { status: "AKTIF" },
    orderBy: { dibuatPada: "desc" },
  });
  if (!key) throw new Error("Belum ada kunci tanda tangan aktif; jalankan rotasiKunciTandaTangan.");
  const privateKey = bukaKunciPrivat({
    ciphertext: key.kunciPrivatTerenkripsi,
    nonce: key.nonce,
    tag: key.tagAutentikasi,
  }, kunciMaster());
  return { kunciId: key.id, tandaTangan: tandaTangani(data, privateKey) };
}
