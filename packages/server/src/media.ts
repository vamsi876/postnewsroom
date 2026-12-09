import { resolve, sep } from "node:path";
import { DomainError } from "./errors";

const ALLOWED = new Set(["image/jpeg", "image/png", "image/webp", "image/gif", "video/mp4", "text/plain"]);

export function mediaRoot(): string {
  return resolve(process.env.DATA_DIR || "./data");
}

export function assertInsideMediaRoot(filePath: string): string {
  const root = mediaRoot();
  const resolved = resolve(filePath);
  if (resolved !== root && !resolved.startsWith(`${root}${sep}`)) {
    throw new DomainError("VALIDATION", "That file is not in the media directory.", 400);
  }
  return resolved;
}

export function assertMediaBytes(mime: string, bytes: Buffer): void {
  if (!ALLOWED.has(mime)) throw new DomainError("VALIDATION", "Upload a JPEG, PNG, WebP, GIF, MP4, or plain text file.", 400);
  if (bytes.length > 8_000_000) throw new DomainError("VALIDATION", "Files must be 8MB or smaller.", 400);
  if (!matchesMagic(mime, bytes)) {
    throw new DomainError("VALIDATION", "That file's contents do not match the type you selected.", 400);
  }
}

function matchesMagic(mime: string, bytes: Buffer): boolean {
  if (bytes.length < 12) return mime === "text/plain" && isPlainText(bytes);
  if (mime === "image/png") return bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  if (mime === "image/jpeg") return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (mime === "image/gif") {
    const head = bytes.subarray(0, 6).toString("ascii");
    return head === "GIF87a" || head === "GIF89a";
  }
  if (mime === "image/webp") return bytes.subarray(0, 4).toString("ascii") === "RIFF" && bytes.subarray(8, 12).toString("ascii") === "WEBP";
  if (mime === "video/mp4") return bytes.subarray(4, 8).toString("ascii") === "ftyp";
  if (mime === "text/plain") return isPlainText(bytes);
  return false;
}

function isPlainText(bytes: Buffer): boolean {
  const sample = bytes.subarray(0, 2000).toString("utf8").toLowerCase();
  if (sample.includes("\u0000")) return false;
  if (sample.includes("<script") || sample.includes("<html") || sample.includes("<!doctype")) return false;
  return true;
}
