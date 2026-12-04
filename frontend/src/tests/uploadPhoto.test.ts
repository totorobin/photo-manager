import { describe, it, expect, vi, afterEach } from 'vitest';
import { uploadPhoto } from '@/api/upload';

type Call = { cmd: string; args: Record<string, unknown> };

/** Replaces the Tauri IPC entry point and records the calls. */
function recordInvokes(): Call[] {
  const calls: Call[] = [];
  const internals = {
    invoke: vi.fn(async (cmd: string, args: Record<string, unknown>) => {
      calls.push({ cmd, args });
      return '/photos/demo_1/photo.jpg';
    }),
  };
  (window as unknown as { __TAURI_INTERNALS__: unknown }).__TAURI_INTERNALS__ = internals;
  return calls;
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

  it('sends the names and the image as base64 in the arguments', async () => {
    const calls = recordInvokes();
    const blob = new Blob([new Uint8Array([1, 2, 3, 4])], { type: 'image/jpeg' });

    const path = await uploadPhoto('voyages/été', blob, 'photo été.jpg');

    expect(path).toBe('/photos/demo_1/photo.jpg');
    expect(calls).toHaveLength(1);
    expect(calls[0].cmd).toBe('upload_photo');
    expect(calls[0].args).toEqual({
      albumId: 'voyages/été',
      filename: 'photo été.jpg',
      data: btoa(String.fromCharCode(1, 2, 3, 4)),
    });
  });
});
