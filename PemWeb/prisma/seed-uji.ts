import { config } from "dotenv";
import path from "node:path";
config({ path: path.resolve(__dirname, "../.env.test"), override: true });
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client";
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";

const connectionString = process.env.DATABASE_URL ?? "";
if (!connectionString.includes("produk_test") && !connectionString.includes("_uji")) {
  throw new Error(
    "seed-uji.ts hanya boleh dijalankan pada basis data uji (produk_test / *_uji)."
  );
}

const sandiUji = process.env.SANDI_UJI ?? "SandiUji123!";
const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString }),
});
const auth = betterAuth({
  database: prismaAdapter(prisma, { provider: "postgresql" }),
  emailAndPassword: { enabled: true, minPasswordLength: 8, maxPasswordLength: 128 },
  user: {
    additionalFields: {
      role: {
        type: ["PENGGUNA", "ADMIN"],
        required: false,
        defaultValue: "PENGGUNA",
        input: false,
      },
    },
  },
});

const EMAIL_UJI = [
  "pengguna1@uji.local",
  "pengguna2@uji.local",
  "admin@uji.local",
];

export const ID_PRODUK_UJI_1 = "clm12uji00000000000009001";
export const ID_PRODUK_UJI_2 = "clm12uji00000000000009002";

async function buatAkun(name: string, email: string, role: "PENGGUNA" | "ADMIN") {
  await auth.api.signUpEmail({
    body: { name, email, password: sandiUji },
  });
  return prisma.user.update({
    where: { email },
    data: { role },
  });
}

async function main() {
  await prisma.riwayatStok.deleteMany({
    where: { produk: { kodeRute: { startsWith: "UJI-E2E-" } } },
  });
  await prisma.produk.deleteMany({
    where: { kodeRute: { startsWith: "UJI-E2E-" } },
  });
  await prisma.session.deleteMany({
    where: { user: { email: { in: EMAIL_UJI } } },
  });
  await prisma.account.deleteMany({
    where: { user: { email: { in: EMAIL_UJI } } },
  });
  await prisma.user.deleteMany({
    where: { email: { in: EMAIL_UJI } },
  });

  const p1 = await buatAkun("Pengguna Satu", EMAIL_UJI[0], "PENGGUNA");
  const p2 = await buatAkun("Pengguna Dua", EMAIL_UJI[1], "PENGGUNA");
  await buatAkun("Admin Uji", EMAIL_UJI[2], "ADMIN");

  await prisma.produk.createMany({
    data: [
      {
        id: ID_PRODUK_UJI_1,
        kodeRute: "UJI-E2E-001",
        nama: "Beras Uji E2E Satu",
        kategori: "Sembako",
        stok: 25,
        stokMinimum: 5,
        satuan: "kg",
        tersedia: true,
        pemilikId: p1.id,
      },
      {
        id: ID_PRODUK_UJI_2,
        kodeRute: "UJI-E2E-002",
        nama: "Minyak Rahasia Pengguna Dua",
        kategori: "Sembako",
        stok: 10,
        stokMinimum: 2,
        satuan: "liter",
        tersedia: true,
        pemilikId: p2.id,
      },
    ],
  });

  console.log("Seed uji E2E selesai: 3 akun sintetis dan 2 produk uji.");
}

main()
  .catch((error) => {
    console.error("Seed uji E2E gagal:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
