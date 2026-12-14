import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client";

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error("DATABASE_URL belum dikonfigurasi.");

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: databaseUrl }) });
const email = process.argv[2];

async function main() {
  if (!email) throw new Error("Pakai: npx tsx prisma/jadikan-admin.ts <email>");
  const user = await prisma.user.update({
    where: { email },
    data: { role: "ADMIN" },
    select: { email: true, role: true },
  });
  console.log("Peran diperbarui:", user);
}

main().finally(() => prisma.$disconnect());
