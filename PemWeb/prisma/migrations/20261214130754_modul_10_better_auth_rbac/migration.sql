-- Relasi ini opsional agar produk lama tetap tersimpan tanpa pemilik.
ALTER TABLE "Produk" ADD COLUMN "pemilikId" TEXT;
CREATE INDEX "Produk_pemilikId_idx" ON "Produk"("pemilikId");

-- Pertahankan akun lama dan ID-nya. Session lama dicabut karena format token
-- sesi Modul 5 tidak kompatibel dengan cookie Better Auth.
ALTER TABLE "Session" DROP CONSTRAINT "Session_userId_fkey";
DROP TABLE "Session";
ALTER TABLE "User" RENAME TO "user";
ALTER TABLE "user" RENAME COLUMN "dibuatPada" TO "createdAt";
ALTER TABLE "user" RENAME COLUMN "diperbaruiPada" TO "updatedAt";
ALTER TABLE "user" ADD COLUMN "name" TEXT;
UPDATE "user" SET "name" = split_part("email", '@', 1);
ALTER TABLE "user" ALTER COLUMN "name" SET NOT NULL;
ALTER TABLE "user" ADD COLUMN "emailVerified" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "user" ADD COLUMN "image" TEXT;
ALTER TABLE "user" ALTER COLUMN "passwordHash" DROP NOT NULL;

-- Role sebelumnya enum PETUGAS/ADMIN; semua akun non-admin menjadi PENGGUNA.
ALTER TABLE "user" ALTER COLUMN "role" DROP DEFAULT;
ALTER TABLE "user" ALTER COLUMN "role" TYPE TEXT USING
  CASE WHEN "role"::TEXT = 'ADMIN' THEN 'ADMIN' ELSE 'PENGGUNA' END;
ALTER TABLE "user" ALTER COLUMN "role" SET DEFAULT 'PENGGUNA';
DROP TYPE "Role";

-- passwordHash lama dibiarkan sebagai kolom tak terpetakan agar data tidak
-- hilang. Better Auth memakai scrypt; akun lama perlu mendaftar ulang dengan
-- email baru atau direset secara terkontrol sebelum dipakai.
CREATE TABLE "session" (
  "id" TEXT NOT NULL,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "token" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  "ipAddress" TEXT,
  "userAgent" TEXT,
  "userId" TEXT NOT NULL,
  CONSTRAINT "session_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "session_token_key" ON "session"("token");
CREATE INDEX "session_userId_idx" ON "session"("userId");

CREATE TABLE "account" (
  "id" TEXT NOT NULL,
  "accountId" TEXT NOT NULL,
  "providerId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "accessToken" TEXT,
  "refreshToken" TEXT,
  "idToken" TEXT,
  "accessTokenExpiresAt" TIMESTAMP(3),
  "refreshTokenExpiresAt" TIMESTAMP(3),
  "scope" TEXT,
  "password" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "account_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "account_userId_idx" ON "account"("userId");

CREATE TABLE "verification" (
  "id" TEXT NOT NULL,
  "identifier" TEXT NOT NULL,
  "value" TEXT NOT NULL,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "verification_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "verification_identifier_idx" ON "verification"("identifier");

ALTER TABLE "user" RENAME CONSTRAINT "User_pkey" TO "user_pkey";
ALTER INDEX "User_email_key" RENAME TO "user_email_key";
ALTER TABLE "Produk" ADD CONSTRAINT "Produk_pemilikId_fkey"
  FOREIGN KEY ("pemilikId") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "session" ADD CONSTRAINT "session_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "account" ADD CONSTRAINT "account_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
