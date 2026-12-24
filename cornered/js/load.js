// Binary files travel as base64 inside JSON, because some hosts will only hand out .glb and .bin files as downloads.
export async function bytes(path) {
  const r = await fetch(path + '.json'); if (!r.ok) throw new Error('Could not load ' + path); const { base64 } = await r.json(); if (Uint8Array.fromBase64) return Uint8Array.fromBase64(base64).buffer;
  const s = atob(base64), b = new Uint8Array(s.length); for (let i = 0; i < b.length; i++) b[i] = s.charCodeAt(i); return b.buffer;
}
