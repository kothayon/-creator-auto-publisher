import type { Provider } from "./app-types";

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function toBase64Url(bytes: Uint8Array) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

function fromBase64Url(value: string) {
  const normalized = value.replaceAll("-", "+").replaceAll("_", "/");
  const binary = atob(normalized + "=".repeat((4 - normalized.length % 4) % 4));
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

async function encryptionKey(secret: string) {
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(secret));
  return crypto.subtle.importKey("raw", digest, { name: "AES-GCM" }, false, ["encrypt", "decrypt"]);
}

export async function encryptToken(value: string, secret: string) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await encryptionKey(secret), encoder.encode(value));
  return `${toBase64Url(iv)}.${toBase64Url(new Uint8Array(encrypted))}`;
}

export async function decryptToken(envelope: string, secret: string) {
  const [ivPart, encryptedPart] = envelope.split(".");
  if (!ivPart || !encryptedPart) throw new Error("Invalid encrypted token envelope");
  return decoder.decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: fromBase64Url(ivPart) }, await encryptionKey(secret), fromBase64Url(encryptedPart)));
}

interface OAuthState {
  userId: string;
  provider: Provider;
  expiresAt: number;
  nonce: string;
}

async function hmacKey(secret: string) {
  return crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}

export async function createOAuthState(userId: string, provider: Provider, secret: string) {
  const payload: OAuthState = { userId, provider, expiresAt: Date.now() + 10 * 60 * 1000, nonce: toBase64Url(crypto.getRandomValues(new Uint8Array(18))) };
  const encoded = toBase64Url(encoder.encode(JSON.stringify(payload)));
  const signature = await crypto.subtle.sign("HMAC", await hmacKey(secret), encoder.encode(encoded));
  return `${encoded}.${toBase64Url(new Uint8Array(signature))}`;
}

export async function verifyOAuthState(state: string, provider: Provider, secret: string): Promise<OAuthState | null> {
  const [encoded, suppliedSignature] = state.split(".");
  if (!encoded || !suppliedSignature) return null;
  const valid = await crypto.subtle.verify("HMAC", await hmacKey(secret), fromBase64Url(suppliedSignature), encoder.encode(encoded));
  if (!valid) return null;
  try {
    const payload = JSON.parse(decoder.decode(fromBase64Url(encoded))) as OAuthState;
    if (payload.provider !== provider || !payload.userId || payload.expiresAt < Date.now()) return null;
    return payload;
  } catch {
    return null;
  }
}