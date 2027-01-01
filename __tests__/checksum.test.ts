import { canonicalStringify, sha256Hex } from '../src/state/checksum';

describe('RC-006 SHA-256 checksum (pure TS, no native dependency)', () => {
  it('matches published SHA-256 test vectors', () => {
    // FIPS 180-4 examples.
    expect(sha256Hex('')).toBe(
      'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
    );
    expect(sha256Hex('abc')).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
    expect(
      sha256Hex('abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq'),
    ).toBe(
      '248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1',
    );
  });

  it('hashes non-ASCII text as UTF-8', () => {
    // 'é' is 0xC3 0xA9 in UTF-8; vector computed independently.
    expect(sha256Hex('é')).toBe(
      '4a99557e4033c3539de2eb65472017cad5f9557f7a0625a09f1c3f6e2ba69c4c',
    );
  });

  it('canonical stringify is key-order independent', () => {
    expect(canonicalStringify({ b: 1, a: { d: 4, c: 3 } })).toBe(
      canonicalStringify({ a: { c: 3, d: 4 }, b: 1 }),
    );
    expect(canonicalStringify({ a: [1, { z: 2, y: 3 }] })).toBe(
      '{"a":[1,{"y":3,"z":2}]}',
    );
  });
});
