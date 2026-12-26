// The open shop's keys. They come from SESSION_SECRET, so there's no extra secret to copy around.
// Changing SESSION_SECRET means making a new demo vault. A plain .mjs file, because db/setup.mjs uses it too.
import { hkdfSync } from "node:crypto";

export function demoKey(name) {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) throw new Error("SESSION_SECRET must be at least 32 characters");
  return new Uint8Array(hkdfSync("sha256", secret, "", `waxbill open shop: ${name}`, 32));
}
