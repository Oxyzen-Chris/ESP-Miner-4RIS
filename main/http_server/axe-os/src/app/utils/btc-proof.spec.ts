import { bytesToHex, buildProof, decodeScript, dsha256, hexToBytes, reversed, sha256 } from './btc-proof';

const GENESIS_HEADER = '0100000000000000000000000000000000000000000000000000000000000000000000003ba3edfd7a7b12b27ac72c3e67768f617fc81bc3888a51323a9fb8aa4b1e5e4a29ab5f49ffff001d1dac2b7c';

describe('btc-proof', () => {
  it('computes SHA-256', () => {
    expect(bytesToHex(sha256(new TextEncoder().encode('abc'))))
      .toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  });

  it('hashes the genesis block header and checks the reported difficulty', () => {
    const hash = bytesToHex(reversed(dsha256(hexToBytes(GENESIS_HEADER))));
    expect(hash).toBe('000000000019d6689c085ae165831e934ff763ae46a2a6c172b3f1b60a8ce26f');
    const proof = buildProof({ header: GENESIS_HEADER, difficulty: 1.0000000000000002, extranonce2: '' });
    expect(proof.recomputedDifficulty).toBeGreaterThan(1);
    expect(buildProof({ header: GENESIS_HEADER, difficulty: proof.recomputedDifficulty, extranonce2: '' }).matches).toBeTrue();
    expect(proof.matches).toBeFalse();
  });

  it('decodes standard scripts to addresses', () => {
    const p2pkh = decodeScript(hexToBytes('76a91462e907b15cbf27d5425399ebf6f0fb50ebb88f1888ac'));
    expect(p2pkh.address).toBe('1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa');
    const p2wpkh = decodeScript(hexToBytes('0014751e76e8199196d454941c45d1b3a323f1433bd6'));
    expect(p2wpkh.address).toBe('bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4');
  });
});
