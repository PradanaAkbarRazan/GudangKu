-- Sambungkan kredensial Argon2 lama ke tabel account Better Auth.
-- Hash lama tetap diverifikasi dengan kompatibilitas di lib/auth.ts.
INSERT INTO "account" (
  "id", "accountId", "providerId", "userId", "password", "createdAt", "updatedAt"
)
SELECT
  'legacy-' || "id", "id", 'credential', "id", "passwordHash",
  CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "user"
WHERE "passwordHash" LIKE '$argon2id$%'
  AND NOT EXISTS (
    SELECT 1 FROM "account" a
    WHERE a."userId" = "user"."id" AND a."providerId" = 'credential'
  );
