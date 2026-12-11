/**
 * Codes courts des QR : 8 caractères tirés d'un alphabet sans ambiguïté
 * (pas de 0/O, 1/I/L), générés avec un aléa cryptographique.
 * 31^8 ≈ 850 milliards de combinaisons : impossible de deviner les autres cartes.
 */
const ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";

export function generateShortCode(length = 8): string {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  // 256 % 31 ≠ 0 : on rejette les octets ≥ 248 pour une distribution uniforme.
  let out = "";
  let i = 0;
  while (out.length < length) {
    if (i >= bytes.length) {
      crypto.getRandomValues(bytes);
      i = 0;
    }
    const b = bytes[i++];
    if (b < 248) out += ALPHABET[b % ALPHABET.length];
  }
  return out;
}

/** URL publique d'une carte. NEXT_PUBLIC_BASE_URL est prioritaire (domaine de prod). */
export function publicMenuUrl(shortCode: string): string {
  const base =
    process.env.NEXT_PUBLIC_BASE_URL?.replace(/\/$/, "") ??
    (typeof window !== "undefined" ? window.location.origin : "");
  return `${base}/m/${shortCode}`;
}
