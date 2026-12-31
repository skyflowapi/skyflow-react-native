/*
    Copyright (c) 2022 Skyflow, Inc.
*/
// Uses the real jwt-decode: Hermes has no global atob before React Native 0.74.
import isTokenValid from '../../src/utils/jwt-utils';
import { decodeBase64 } from '../../src/utils/jwt-utils/base64';

const encode = (value) =>
  Buffer.from(JSON.stringify(value)).toString('base64url');
const createToken = (claims) =>
  `${encode({ alg: 'HS256' })}.${encode(claims)}.signature`;
const now = () => Math.floor(Date.now() / 1000);

describe('isTokenValid when atob is missing', () => {
  const originalAtob = global.atob;

  beforeEach(() => {
    delete global.atob;
  });

  afterEach(() => {
    global.atob = originalAtob;
  });

  it('accepts a valid token', () => {
    expect(isTokenValid(createToken({ exp: now() + 3600 }))).toBe(true);
  });

  it('rejects an expired token', () => {
    expect(isTokenValid(createToken({ exp: now() - 3600 }))).toBe(false);
  });

  it('reads claims with non-English characters', () => {
    const claims = { name: 'Zoë 日本 😀 ???>>>', exp: now() + 3600 };
    expect(isTokenValid(createToken(claims))).toBe(true);
  });

  it('throws for a malformed token and leaves no global atob behind', () => {
    expect(() => isTokenValid('a.!!!!.c')).toThrow('Invalid token specified');
    expect('atob' in global).toBe(false);
  });

  it('leaves no global atob behind after a valid token', () => {
    isTokenValid(createToken({ exp: now() + 3600 }));
    expect('atob' in global).toBe(false);
  });
});

describe('isTokenValid when atob exists', () => {
  it('uses the existing atob', () => {
    const originalAtob = global.atob;
    // Not based on the real atob, because Node 14 does not have one.
    const existingAtob = jest.fn((value) =>
      Buffer.from(value, 'base64').toString('latin1')
    );
    global.atob = existingAtob;
    try {
      expect(isTokenValid(createToken({ exp: now() + 3600 }))).toBe(true);
      expect(existingAtob).toHaveBeenCalled();
      expect(global.atob).toBe(existingAtob);
    } finally {
      global.atob = originalAtob;
    }
  });
});

describe('decodeBase64', () => {
  it('matches Node for every byte value and padding length', () => {
    const bytes = Buffer.from([...Array(256).keys()]);
    for (let length = 0; length <= bytes.length; length += 1) {
      const part = bytes.subarray(0, length);
      expect(decodeBase64(part.toString('base64'))).toBe(
        part.toString('latin1')
      );
    }
  });

  it('throws for invalid input', () => {
    expect(() => decodeBase64('A')).toThrow('Invalid base64 string');
    expect(() => decodeBase64('ab*d')).toThrow('Invalid base64 string');
  });
});
