/*
 Copyright (c) 2022 Skyflow, Inc.
*/
const BASE64_CHARS =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

// Same result as the standard atob: one character per decoded byte.
export const decodeBase64 = (input: string): string => {
  const encoded = input.replace(/=+$/, '');
  if (encoded.length % 4 === 1) {
    throw new Error('Invalid base64 string');
  }

  let output = '';
  let buffer = 0;
  let bits = 0;
  for (const char of encoded) {
    const value = BASE64_CHARS.indexOf(char);
    if (value === -1) {
      throw new Error('Invalid base64 string');
    }
    buffer = ((buffer << 6) | value) & 0xffff;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      output += String.fromCharCode((buffer >> bits) & 0xff);
    }
  }
  return output;
};

// jwt-decode 4 needs a global atob, which Hermes lacks before React Native 0.74.
// Provide one only while the synchronous callback runs, so the host app's
// globals are left unchanged.
export const withAtob = <T>(callback: () => T): T => {
  const globalScope = globalThis as any;
  if (typeof globalScope.atob === 'function') {
    return callback();
  }
  globalScope.atob = decodeBase64;
  try {
    return callback();
  } finally {
    delete globalScope.atob;
  }
};
