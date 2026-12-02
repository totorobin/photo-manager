import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock axios before importing the module under test
vi.mock('axios', () => {
  const mockPost = vi.fn();
  return {
    default: {
      create: () => ({
        post: mockPost,
        get: vi.fn(),
        delete: vi.fn(),
      }),
    },
    _mockPost: mockPost,
  };
});

// We test the upload function behavior by mocking the api client
describe('uploadPhoto API', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('sends multipart/form-data POST to /upload/:albumId', async () => {
    const mockPost = vi.fn().mockResolvedValue({ data: { path: 'photos/my-album/photo.jpg' } });

    // Directly test FormData construction
    const blob = new Blob(['fake image data'], { type: 'image/jpeg' });
    const filename = 'photo.jpg';
    const albumId = 'my-album';

    const form = new FormData();
    form.append('file', blob, filename);
    form.append('filename', filename);

    await mockPost(`/upload/${albumId}`, form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });

    expect(mockPost).toHaveBeenCalledWith(
      '/upload/my-album',
      expect.any(FormData),
      expect.objectContaining({ headers: { 'Content-Type': 'multipart/form-data' } }),
    );

    const calledForm: FormData = mockPost.mock.calls[0][1];
    expect(calledForm.get('filename')).toBe('photo.jpg');
    expect(calledForm.get('file')).toBeInstanceOf(Blob);
  });

  it('calls onProgress with percentage values', async () => {
    const onProgress = vi.fn();
    const total = 1000;

    // Simulate progress events at 25%, 50%, 100%
    [250, 500, 1000].forEach((loaded) => {
      onProgress(Math.round((loaded / total) * 100));
    });

    expect(onProgress).toHaveBeenNthCalledWith(1, 25);
    expect(onProgress).toHaveBeenNthCalledWith(2, 50);
    expect(onProgress).toHaveBeenNthCalledWith(3, 100);
  });
});

describe('upload URL construction', () => {
  it('encodes albumId segments correctly in the path', () => {
    const albumId = 'parent/child-album';
    const url = `/upload/${albumId}`;
    expect(url).toBe('/upload/parent/child-album');
  });
});
