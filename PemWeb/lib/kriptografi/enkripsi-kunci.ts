import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

export function enkripsiKunciPrivat(kunciPrivat: string, master: Buffer) {
  if (master.length !== 32) throw new Error("Kunci master harus 32 byte.");
  const nonce = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", master, nonce);
  const ciphertext = Buffer.concat([cipher.update(kunciPrivat, "utf8"), cipher.final()]);
  return {
    ciphertext: ciphertext.toString("base64"),
    nonce: nonce.toString("base64"),
    tag: cipher.getAuthTag().toString("base64"),
  };
}

export function bukaKunciPrivat(
  tersimpan: { ciphertext: string; nonce: string; tag: string },
  master: Buffer
): string {
  if (master.length !== 32) throw new Error("Kunci master harus 32 byte.");
  const decipher = createDecipheriv("aes-256-gcm", master, Buffer.from(tersimpan.nonce, "base64"));
  decipher.setAuthTag(Buffer.from(tersimpan.tag, "base64"));
  return Buffer.concat([
    decipher.update(Buffer.from(tersimpan.ciphertext, "base64")),
    decipher.final(),
  ]).toString("utf8");
}
