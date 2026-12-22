CREATE TYPE "StatusKunciTandaTangan" AS ENUM ('AKTIF', 'DICABUT');

CREATE TABLE "KunciTandaTangan" (
    "id" TEXT NOT NULL,
    "kunciPublik" TEXT NOT NULL,
    "kunciPrivatTerenkripsi" TEXT NOT NULL,
    "nonce" TEXT NOT NULL,
    "tagAutentikasi" TEXT NOT NULL,
    "status" "StatusKunciTandaTangan" NOT NULL DEFAULT 'AKTIF',
    "dibuatPada" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "dicabutPada" TIMESTAMP(3),
    CONSTRAINT "KunciTandaTangan_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "RiwayatStok"
    ADD COLUMN "tandaTangan" TEXT,
    ADD COLUMN "kunciId" TEXT;

ALTER TABLE "RiwayatStok"
    ADD CONSTRAINT "RiwayatStok_kunciId_fkey"
    FOREIGN KEY ("kunciId") REFERENCES "KunciTandaTangan"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;
