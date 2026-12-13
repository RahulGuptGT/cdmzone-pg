import crypto from "node:crypto";

export function sha256Hex(value: string): string {
  return crypto.createHash("sha256").update(value, "utf8").digest("hex");
}

export function hmacSha256Hex(secret: string, payload: string): string {
  return crypto.createHmac("sha256", secret).update(payload, "utf8").digest("hex");
}

export function timingSafeEqualHex(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function getMasterKey(): Buffer {
  const hex = process.env.ENCRYPTION_MASTER_KEY || "";
  if (hex.length !== 64) {
    throw new Error("ENCRYPTION_MASTER_KEY must be a 64-char hex string.");
  }
  return Buffer.from(hex, "hex");
}

export function encryptSecret(plaintext: string): string {
  const key = getMasterKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("hex")}.${tag.toString("hex")}.${encrypted.toString("hex")}`;
}

export function decryptSecret(ciphertext: string): string {
  const key = getMasterKey();
  const [ivHex, tagHex, dataHex] = ciphertext.split(".");
  if (!ivHex || !tagHex || !dataHex) {
    throw new Error("Invalid encrypted secret format.");
  }
  const decipher = crypto.createDecipheriv("aes-256-gcm", key, Buffer.from(ivHex, "hex"));
  decipher.setAuthTag(Buffer.from(tagHex, "hex"));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(dataHex, "hex")),
    decipher.final(),
  ]);
  return decrypted.toString("utf8");
}

export function generateApiKeyPair(mode: "live" | "test") {
  const pubToken = crypto.randomBytes(12).toString("hex");
  const secToken = crypto.randomBytes(24).toString("hex");
  const whToken = crypto.randomBytes(20).toString("hex");

  const publicKey = `pk_${mode}_${pubToken}`;
  const secretKey = `sk_${mode}_${secToken}`;
  const webhookSecret = `whsec_${whToken}`;

  return {
    publicKey,
    secretKey,
    secretKeyHash: sha256Hex(secretKey),
    secretKeyPrefix: `${secretKey.slice(0, 14)}...`,
    webhookSecret,
  };
}

export function generateDeviceSecret(): string {
  return `devsec_${crypto.randomBytes(24).toString("hex")}`;
}

export function generateOrderId(): string {
  return `ord_${crypto.randomBytes(10).toString("hex")}`;
}
