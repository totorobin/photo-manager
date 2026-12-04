import { describe, it, expect, vi, afterEach } from 'vitest';
import { uploadPhoto } from '@/api/upload';

type Call = { cmd: string; args: unknown; options?: { headers?: Record<string, string> } };

/** Replaces the Tauri IPC entry point and records the calls. */
function recordInvokes(): Call[] {
  const calls: Call[] = [];
  const internals = {
    invoke: vi.fn(async (cmd: string, args: unknown, options?: Call['options']) => {
      calls.push({ cmd, args, options });
      return '/photos/demo_1/photo.jpg';
    }),
  };
  (window as unknown as { __TAURI_INTERNALS__: unknown }).__TAURI_INTERNALS__ = internals;
  return calls;
}

function decodeHeader(value: string): string {
  return new TextDecoder().decode(Uint8Array.from(atob(value), (c) => c.charCodeAt(0)));
}

describe('uploadPhoto', () => {
  afterEach(() => {
    delete (window as unknown as { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__;
  });

  it('refuses an empty image instead of sending it', async () => {
    const calls = recordInvokes();

    await expect(uploadPhoto('demo_1', new Blob([]), 'vide.jpg')).rejects.toThrow('Empty image');

    expect(calls).toHaveLength(0);
  });

  it('sends the bytes as a raw body and the names as base64 headers', async () => {
    const calls = recordInvokes();
    const blob = new Blob([new Uint8Array([1, 2, 3, 4])], { type: 'image/jpeg' });

    const path = await uploadPhoto('voyages/été', blob, 'photo été.jpg');

    expect(path).toBe('/photos/demo_1/photo.jpg');
    expect(calls).toHaveLength(1);
    expect(calls[0].cmd).toBe('upload_photo');
    expect(calls[0].args).toBeInstanceOf(ArrayBuffer);
    expect(Array.from(new Uint8Array(calls[0].args as ArrayBuffer))).toEqual([1, 2, 3, 4]);
    const headers = calls[0].options?.headers ?? {};
    expect(decodeHeader(headers['x-album-id'])).toBe('voyages/été');
    expect(decodeHeader(headers['x-filename'])).toBe('photo été.jpg');
  });
});
