import { describe, it, expect, beforeEach } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import { useUploadQueueStore, DEFAULT_RESIZE } from '@/stores/uploadQueue';

function file(name: string): File {
  return new File(['data'], name, { type: 'image/jpeg' });
}

describe('upload queue store', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it('enqueues one pending task per file, with a copy of the resize options', () => {
    const queue = useUploadQueueStore();
    const options = { ...DEFAULT_RESIZE, quality: 0.5 };

    queue.enqueue('demo_1', [file('a.jpg'), file('b.jpg')], options);
    options.quality = 0.1;

    expect(queue.tasks).toHaveLength(2);
    expect(queue.pendingCount).toBe(2);
    expect(queue.tasks[0]).toMatchObject({ albumId: 'demo_1', filename: 'a.jpg', status: 'pending' });
    expect(queue.tasks[0].resizeOptions.quality).toBe(0.5);
    expect(queue.isEmpty).toBe(false);
  });

  it('counts tasks by status', () => {
    const queue = useUploadQueueStore();
    queue.enqueue('demo_1', [file('a.jpg'), file('b.jpg'), file('c.jpg'), file('d.jpg')]);
    const [a, b, c, d] = queue.tasks;

    queue.updateTask(a.id, { status: 'resizing' });
    queue.updateTask(b.id, { status: 'uploading' });
    queue.updateTask(c.id, { status: 'done' });
    queue.updateTask(d.id, { status: 'error', error: 'FTP upload failed' });

    expect(queue.activeCount).toBe(2);
    expect(queue.hasActive).toBe(true);
    expect(queue.doneCount).toBe(1);
    expect(queue.errorCount).toBe(1);
    expect(queue.pendingCount).toBe(0);
  });

  it('retryTask puts a failed task back in the pending state', () => {
    const queue = useUploadQueueStore();
    queue.enqueue('demo_1', [file('a.jpg')]);
    const task = queue.tasks[0];
    queue.updateTask(task.id, { status: 'error', error: 'network', progress: 40 });

    queue.retryTask(task.id);

    expect(task).toMatchObject({ status: 'pending', progress: 0, error: undefined });
  });

  it('clearDone keeps the tasks that are not finished', () => {
    const queue = useUploadQueueStore();
    queue.enqueue('demo_1', [file('a.jpg'), file('b.jpg')]);
    queue.updateTask(queue.tasks[0].id, { status: 'done' });

    queue.clearDone();

    expect(queue.tasks.map((t) => t.filename)).toEqual(['b.jpg']);
  });

  it('nextPending returns the first task waiting to be processed', () => {
    const queue = useUploadQueueStore();
    queue.enqueue('demo_1', [file('a.jpg'), file('b.jpg')]);
    queue.updateTask(queue.tasks[0].id, { status: 'uploading' });

    expect(queue.nextPending()?.filename).toBe('b.jpg');
  });
});
