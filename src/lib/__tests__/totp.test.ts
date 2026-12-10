import { describe, expect, it } from 'vitest';
import { kodeTotp } from '../../../scripts/totp.mjs';

// Vektor uji RFC 6238 (SHA1, rahasia ASCII "12345678901234567890" = base32 di bawah), 6 digit.
const RAHASIA = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';

describe('kodeTotp', () => {
  it('cocok dengan vektor uji RFC 6238', () => {
    expect(kodeTotp(RAHASIA, 59_000)).toBe('287082');
    expect(kodeTotp(RAHASIA, 1_111_111_109_000)).toBe('081804');
    expect(kodeTotp(RAHASIA, 1_234_567_890_000)).toBe('005924');
    expect(kodeTotp(RAHASIA, 20_000_000_000_000)).toBe('353130');
  });
});
