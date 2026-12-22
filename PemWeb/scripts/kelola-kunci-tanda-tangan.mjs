import "dotenv/config";
import { createCipheriv, createHash, generateKeyPairSync, randomBytes } from "node:crypto";
import pg from "pg";

const { Pool } = pg;
const [aksi, id] = process.argv.slice(2);
const masterHex = process.env.GUDANGKU_KEY_ENCRYPTION_SECRET;
if (!/^[a-f0-9]{64}$/i.test(masterHex ?? "")) {
  throw new Error("GUDANGKU_KEY_ENCRYPTION_SECRET harus berisi 64 digit heksadesimal.");
}

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
try {
  if (aksi === "rotasi") {
    const pair = generateKeyPairSync("ed25519");
    const publicKey = pair.publicKey.export({ type: "spki", format: "pem" }).toString();
    const privateKey = pair.privateKey.export({ type: "pkcs8", format: "pem" }).toString();
    const keyId = createHash("sha256").update(publicKey).digest("hex").slice(0, 24);
    const nonce = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", Buffer.from(masterHex, "hex"), nonce);
    const ciphertext = Buffer.concat([cipher.update(privateKey, "utf8"), cipher.final()]);
    await pool.query("BEGIN");
    try {
      await pool.query(
        'UPDATE "KunciTandaTangan" SET "status" = \'DICABUT\', "dicabutPada" = NOW() WHERE "status" = \'AKTIF\''
      );
      await pool.query(
        'INSERT INTO "KunciTandaTangan" ("id", "kunciPublik", "kunciPrivatTerenkripsi", "nonce", "tagAutentikasi") VALUES ($1, $2, $3, $4, $5)',
        [keyId, publicKey, ciphertext.toString("base64"), nonce.toString("base64"), cipher.getAuthTag().toString("base64")]
      );
      await pool.query("COMMIT");
    } catch (error) {
      await pool.query("ROLLBACK");
      throw error;
    }
    console.log(`Kunci aktif baru dibuat: ${keyId}`);
  } else if (aksi === "cabut" && id) {
    const result = await pool.query(
      'UPDATE "KunciTandaTangan" SET "status" = \'DICABUT\', "dicabutPada" = NOW() WHERE "id" = $1 AND "status" = \'AKTIF\'',
      [id]
    );
    if (result.rowCount !== 1) throw new Error("Kunci aktif tidak ditemukan atau sudah dicabut.");
    console.log(`Kunci dicabut: ${id}`);
  } else {
    throw new Error("Gunakan: npm run kunci:rotasi | npm run kunci:cabut -- <key-id>");
  }
} finally {
  await pool.end();
}
