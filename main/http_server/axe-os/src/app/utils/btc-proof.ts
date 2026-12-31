// Pure TypeScript helpers used by the ExtraBoard to decode the coinbase transaction and to
// re-verify the best share (the browser cannot use crypto.subtle on plain http:// pages).

const K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
]);

export function sha256(data: Uint8Array): Uint8Array {
  const h = new Uint32Array([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]);
  const padded = new Uint8Array(((data.length + 9 + 63) >> 6) << 6);
  padded.set(data);
  padded[data.length] = 0x80;
  const dv = new DataView(padded.buffer);
  dv.setUint32(padded.length - 8, Math.floor((data.length * 8) / 0x100000000));
  dv.setUint32(padded.length - 4, (data.length * 8) >>> 0);
  const w = new Uint32Array(64);
  for (let off = 0; off < padded.length; off += 64) {
    for (let i = 0; i < 16; i++) w[i] = dv.getUint32(off + i * 4);
    for (let i = 16; i < 64; i++) {
      const a = w[i - 15], b = w[i - 2];
      const s0 = ((a >>> 7) | (a << 25)) ^ ((a >>> 18) | (a << 14)) ^ (a >>> 3);
      const s1 = ((b >>> 17) | (b << 15)) ^ ((b >>> 19) | (b << 13)) ^ (b >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }
    let [a, b, c, d, e, f, g, hh] = h;
    for (let i = 0; i < 64; i++) {
      const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
      const ch = (e & f) ^ (~e & g);
      const t1 = (hh + S1 + ch + K[i] + w[i]) >>> 0;
      const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (S0 + maj) >>> 0;
      hh = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
    }
    h[0] += a; h[1] += b; h[2] += c; h[3] += d; h[4] += e; h[5] += f; h[6] += g; h[7] += hh;
  }
  const out = new Uint8Array(32);
  const odv = new DataView(out.buffer);
  for (let i = 0; i < 8; i++) odv.setUint32(i * 4, h[i] >>> 0);
  return out;
}

export const dsha256 = (d: Uint8Array) => sha256(sha256(d));

export function hexToBytes(hex: string): Uint8Array {
  const out = new Uint8Array(Math.floor(hex.length / 2));
  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.substr(i * 2, 2), 16);
  return out;
}

export const bytesToHex = (b: Uint8Array): string => Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
export const reversed = (b: Uint8Array): Uint8Array => Uint8Array.from(b).reverse();
export const concat = (...parts: Uint8Array[]): Uint8Array => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
};

const B58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
function base58check(version: number, payload: Uint8Array): string {
  const body = concat(Uint8Array.of(version), payload);
  const data = concat(body, sha256(sha256(body)).slice(0, 4));
  let n = 0n;
  for (const b of data) n = (n << 8n) | BigInt(b);
  let s = '';
  while (n > 0n) { s = B58[Number(n % 58n)] + s; n /= 58n; }
  for (const b of data) { if (b === 0) s = '1' + s; else break; }
  return s;
}

const B32 = 'qpzry9x8gf2tvdw0s3jn54khce6mua7l';
function bech32Polymod(values: number[]): number {
  const G = [0x3b6a57b2, 0x26508e6d, 0x1ea119fa, 0x3d4233dd, 0x2a1462b3];
  let chk = 1;
  for (const v of values) {
    const top = chk >>> 25;
    chk = ((chk & 0x1ffffff) << 5) ^ v;
    for (let i = 0; i < 5; i++) if ((top >>> i) & 1) chk ^= G[i];
  }
  return chk >>> 0;
}
function segwitAddress(hrp: string, version: number, program: Uint8Array): string {
  const bits: number[] = [];
  let acc = 0, nb = 0;
  for (const b of program) {
    acc = (acc << 8) | b; nb += 8;
    while (nb >= 5) { nb -= 5; bits.push((acc >>> nb) & 31); }
  }
  if (nb > 0) bits.push((acc << (5 - nb)) & 31);
  const data = [version, ...bits];
  const hrpExp = [...hrp].map(c => c.charCodeAt(0) >> 5).concat([0], [...hrp].map(c => c.charCodeAt(0) & 31));
  const constant = version === 0 ? 1 : 0x2bc830a3;
  const mod = bech32Polymod([...hrpExp, ...data, 0, 0, 0, 0, 0, 0]) ^ constant;
  const checksum = Array.from({ length: 6 }, (_, i) => (mod >>> (5 * (5 - i))) & 31);
  return hrp + '1' + [...data, ...checksum].map(v => B32[v]).join('');
}

export interface ScriptInfo { type: string; address: string; asm: string; }

export function decodeScript(script: Uint8Array, hrp = 'bc'): ScriptInfo {
  const hex = bytesToHex(script);
  const n = script.length;
  if (n === 25 && script[0] === 0x76 && script[1] === 0xa9 && script[2] === 0x14 && script[23] === 0x88 && script[24] === 0xac) {
    return { type: 'P2PKH', address: base58check(0x00, script.slice(3, 23)), asm: `OP_DUP OP_HASH160 ${hex.slice(6, 46)} OP_EQUALVERIFY OP_CHECKSIG` };
  }
  if (n === 23 && script[0] === 0xa9 && script[1] === 0x14 && script[22] === 0x87) {
    return { type: 'P2SH', address: base58check(0x05, script.slice(2, 22)), asm: `OP_HASH160 ${hex.slice(4, 44)} OP_EQUAL` };
  }
  if (n === 22 && script[0] === 0x00 && script[1] === 0x14) {
    return { type: 'P2WPKH', address: segwitAddress(hrp, 0, script.slice(2)), asm: `OP_0 ${hex.slice(4)}` };
  }
  if (n === 34 && script[0] === 0x00 && script[1] === 0x20) {
    return { type: 'P2WSH', address: segwitAddress(hrp, 0, script.slice(2)), asm: `OP_0 ${hex.slice(4)}` };
  }
  if (n === 34 && script[0] === 0x51 && script[1] === 0x20) {
    return { type: 'P2TR', address: segwitAddress(hrp, 1, script.slice(2)), asm: `OP_1 ${hex.slice(4)}` };
  }
  if ((n === 35 && script[0] === 0x21 && script[34] === 0xac) || (n === 67 && script[0] === 0x41 && script[66] === 0xac)) {
    return { type: 'P2PK', address: '', asm: `${hex.slice(2, -2)} OP_CHECKSIG` };
  }
  if (n > 0 && script[0] === 0x6a) {
    return { type: 'OP_RETURN', address: '', asm: `OP_RETURN ${hex.slice(2)}` };
  }
  return { type: 'Unknown', address: '', asm: hex };
}

export interface CoinbaseOutput { value: bigint; scriptHex: string; info: ScriptInfo; }
export interface CoinbaseTx {
  version: number;
  scriptSigHex: string;
  height: number | null;
  tag: string;
  sequence: number;
  outputs: CoinbaseOutput[];
  locktime: number;
  size: number;
  extranonceOffset: number;
}

class Reader {
  pos = 0;
  constructor(public b: Uint8Array) {}
  take(n: number): Uint8Array {
    if (this.pos + n > this.b.length) throw new Error('Truncated coinbase');
    const r = this.b.slice(this.pos, this.pos + n);
    this.pos += n;
    return r;
  }
  u32(): number { const t = this.take(4); return (t[0] | (t[1] << 8) | (t[2] << 16) | (t[3] << 24)) >>> 0; }
  u64(): bigint { const t = this.take(8); let v = 0n; for (let i = 7; i >= 0; i--) v = (v << 8n) | BigInt(t[i]); return v; }
  varint(): number {
    const f = this.take(1)[0];
    if (f < 0xfd) return f;
    if (f === 0xfd) { const t = this.take(2); return t[0] | (t[1] << 8); }
    if (f === 0xfe) return this.u32();
    return Number(this.u64());
  }
}

export function parseCoinbase(tx: Uint8Array, hrp = 'bc'): CoinbaseTx {
  const r = new Reader(tx);
  const version = r.u32();
  if (r.varint() !== 1) throw new Error('Coinbase must have exactly one input');
  r.take(36);
  const sigLen = r.varint();
  const sigStart = r.pos;
  const sig = r.take(sigLen);
  const sequence = r.u32();
  const nOut = r.varint();
  const outputs: CoinbaseOutput[] = [];
  for (let i = 0; i < nOut; i++) {
    const value = r.u64();
    const script = r.take(r.varint());
    outputs.push({ value, scriptHex: bytesToHex(script), info: decodeScript(script, hrp) });
  }
  const locktime = r.u32();

  let height: number | null = null;
  const hl = sig[0];
  if (hl >= 1 && hl <= 5 && sig.length > hl) {
    height = 0;
    for (let i = hl - 1; i >= 0; i--) height = height * 256 + sig[1 + i];
  }
  const tag = Array.from(sig.slice(1 + (height === null ? 0 : hl)), c => (c >= 32 && c < 127 ? String.fromCharCode(c) : ' '))
    .join('').replace(/\s+/g, ' ').trim();

  return { version, scriptSigHex: bytesToHex(sig), height, tag, sequence, outputs, locktime, size: tx.length, extranonceOffset: sigStart };
}

export interface Template {
  jobId: string;
  coinbase1: string;
  coinbase2: string;
  extranonce1: string;
  extranonce2Len: number;
  merkleBranches: string[];
}

export const buildCoinbase = (t: Template, extranonce2Hex: string): Uint8Array =>
  hexToBytes(t.coinbase1 + t.extranonce1 + extranonce2Hex + t.coinbase2);

const DIFF1_TARGET = 0xffffn << 208n;
export function leToBigInt(b: Uint8Array): bigint {
  let v = 0n;
  for (let i = b.length - 1; i >= 0; i--) v = (v << 8n) | BigInt(b[i]);
  return v;
}

export function hashDifficulty(hash: Uint8Array): number {
  const v = leToBigInt(hash);
  return v === 0n ? Infinity : Number(DIFF1_TARGET) / Number(v);
}

export function nbitsToTarget(nbits: number): bigint {
  const exp = nbits >>> 24;
  const mant = BigInt(nbits & 0x7fffff);
  return exp <= 3 ? mant >> BigInt(8 * (3 - exp)) : mant << BigInt(8 * (exp - 3));
}

export interface ProofStep { label: string; formula: string; value: string; }

export interface BestShareProof {
  difficulty: number;
  recomputedDifficulty: number;
  matches: boolean;
  hash: string;
  coinbaseAvailable: boolean;
  coinbaseVerified: boolean | null;
  merkleVerified: boolean | null;
  header: { version: string; prev: string; merkle: string; ntime: string; nbits: string; nonce: string; hex: string };
  steps: ProofStep[];
  leadingZeroBits: number;
}

export function buildProof(best: any): BestShareProof {
  const header = hexToBytes(best.header);
  const hash = dsha256(header);
  const diff = hashDifficulty(hash);
  const steps: ProofStep[] = [];
  const hex = bytesToHex;

  let coinbaseVerified: boolean | null = null;
  let merkleVerified: boolean | null = null;
  const tpl: Template | undefined = best.template;
  if (tpl) {
    const cb = buildCoinbase(tpl, best.extranonce2);
    const cbHash = dsha256(cb);
    steps.push({ label: 'Coinbase', formula: 'coinbase1 ‖ extranonce1 ‖ extranonce2 ‖ coinbase2', value: hex(cb) });
    steps.push({ label: 'Coinbase txid', formula: 'SHA256(SHA256(coinbase))', value: hex(reversed(cbHash)) });
    let m = cbHash;
    tpl.merkleBranches.forEach((br, i) => {
      m = dsha256(concat(m, hexToBytes(br)));
      steps.push({ label: `Merkle step ${i + 1}`, formula: `SHA256(SHA256(h ‖ ${br.slice(0, 8)}…))`, value: hex(reversed(m)) });
    });
    merkleVerified = hex(m) === hex(header.slice(36, 68));
    coinbaseVerified = merkleVerified;
    steps.push({ label: 'Merkle root', formula: merkleVerified ? 'equals the header field ✔' : 'differs from the header field ✘', value: hex(reversed(m)) });
  }
  steps.push({ label: 'Block header (80 B)', formula: 'version ‖ prev ‖ merkle ‖ ntime ‖ nbits ‖ nonce', value: best.header });
  steps.push({ label: 'First SHA-256', formula: 'SHA256(header)', value: hex(sha256(header)) });
  steps.push({ label: 'Block hash', formula: 'SHA256(SHA256(header)), displayed reversed', value: hex(reversed(hash)) });
  steps.push({ label: 'Difficulty', formula: '0xFFFF·2²⁰⁸ ÷ hash (as a 256-bit integer)', value: diff.toPrecision(10) });

  let lz = 0;
  for (const b of reversed(hash)) {
    if (b === 0) { lz += 8; continue; }
    lz += Math.clz32(b) - 24;
    break;
  }

  return {
    difficulty: best.difficulty,
    recomputedDifficulty: diff,
    matches: Math.abs(diff - best.difficulty) / Math.max(1, best.difficulty) < 1e-6,
    hash: hex(reversed(hash)),
    coinbaseAvailable: !!tpl,
    coinbaseVerified,
    merkleVerified,
    header: {
      version: hex(reversed(header.slice(0, 4))),
      prev: hex(reversed(header.slice(4, 36))),
      merkle: hex(reversed(header.slice(36, 68))),
      ntime: hex(reversed(header.slice(68, 72))),
      nbits: hex(reversed(header.slice(72, 76))),
      nonce: hex(reversed(header.slice(76, 80))),
      hex: best.header
    },
    steps,
    leadingZeroBits: lz
  };
}
