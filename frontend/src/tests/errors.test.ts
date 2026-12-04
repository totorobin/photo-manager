import { describe, it, expect } from 'vitest';
import { errorMessage } from '@/utils/errors';

describe('errorMessage', () => {
  it('returns a string error as is (Tauri commands reject with strings)', () => {
    expect(errorMessage('FTP login failed: 530')).toBe('FTP login failed: 530');
  });

  it('returns the message of an Error', () => {
    expect(errorMessage(new Error('boom'))).toBe('boom');
  });

  it('reads the message of a plain object', () => {
    expect(errorMessage({ message: 'from object' })).toBe('from object');
  });

  it('falls back when there is no usable message', () => {
    expect(errorMessage(undefined)).toBe('Unknown error');
    expect(errorMessage('')).toBe('Unknown error');
    expect(errorMessage({ message: '' }, 'Custom')).toBe('Custom');
  });
});
