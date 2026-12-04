<template>
  <div class="queue-panel" :class="{ collapsed }" data-testid="upload-queue-panel">
    <div class="queue-header" @click="collapsed = !collapsed">
      <span class="queue-title">
        Upload queue
        <span class="queue-badge" data-testid="queue-pending-count">
          {{ queue.pendingCount + queue.activeCount }} pending
        </span>
        <span v-if="queue.doneCount > 0" class="queue-badge done">{{ queue.doneCount }} done</span>
        <span v-if="queue.errorCount > 0" class="queue-badge error">{{ queue.errorCount }} errors</span>
      </span>
      <span class="collapse-btn">{{ collapsed ? '▲' : '▼' }}</span>
    </div>
    <div v-if="!collapsed" class="queue-body">
      <div v-for="task in queue.tasks" :key="task.id" class="queue-item" :data-testid="`queue-task-${task.id}`">
        <span class="task-status-icon" :class="task.status">{{ statusIcon(task.status) }}</span>
        <div class="task-info">
          <span class="task-name">{{ task.filename }}</span>
          <span class="task-size">
            {{ formatSize(task.file.size) }}
            <template v-if="task.resizedSize !== undefined"> → {{ formatSize(task.resizedSize) }}</template>
          </span>
          <div v-if="task.status === 'uploading'" class="progress-bar">
            <div class="progress-fill" :style="{ width: task.progress + '%' }"></div>
          </div>
          <span v-if="task.status === 'error'" class="task-error">{{ task.error }}</span>
        </div>
        <div class="task-actions">
          <button v-if="task.status === 'error'" class="btn-retry" @click="queue.retryTask(task.id)" data-testid="retry-btn">
            Retry
          </button>
          <button v-if="task.status === 'done' || task.status === 'error'" class="btn-remove" @click="queue.removeTask(task.id)">
            ✕
          </button>
        </div>
      </div>
      <div v-if="queue.doneCount > 0" class="queue-footer">
        <button class="btn-link" @click="queue.clearDone()">Clear completed</button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { useUploadQueueStore } from '@/stores/uploadQueue';
import { useUploadQueue } from '@/composables/useUploadQueue';
import { formatSize } from '@/utils/resizeUtils';
import type { UploadStatus } from '@/types';

const queue = useUploadQueueStore();
useUploadQueue(); // activates the auto-process watcher
const collapsed = ref(false);

function statusIcon(status: UploadStatus): string {
  return { pending: '⏳', resizing: '🔄', uploading: '⬆️', done: '✅', error: '❌' }[status];
}
</script>

<style scoped>
.queue-panel {
  position: fixed;
  bottom: 0;
  right: 1.5rem;
  width: 380px;
  background: #1a1a1a;
  border: 1px solid #444;
  border-bottom: none;
  border-radius: 0.6rem 0.6rem 0 0;
  z-index: 90;
  box-shadow: 0 -4px 24px rgba(0, 0, 0, 0.5);
}

.queue-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0.65rem 1rem;
  cursor: pointer;
  user-select: none;
}

.queue-title {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.9rem;
  font-weight: 600;
}

.queue-badge {
  font-size: 0.75rem;
  padding: 0.1rem 0.4rem;
  border-radius: 999px;
  background: #333;
  font-weight: 400;
}

.queue-badge.done {
  background: #052e16;
  color: #bbf7d0;
}

.queue-badge.error {
  background: #450a0a;
  color: #fecaca;
}

.queue-body {
  max-height: 280px;
  overflow-y: auto;
  border-top: 1px solid #333;
}

.queue-item {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.5rem 1rem;
  border-bottom: 1px solid #222;
}

.task-status-icon {
  font-size: 1rem;
  flex-shrink: 0;
}

.task-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
}

.task-name {
  font-size: 0.82rem;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.task-size {
  font-size: 0.72rem;
  color: #888;
}

.task-error {
  font-size: 0.75rem;
  color: #fca5a5;
}

.progress-bar {
  height: 4px;
  background: #333;
  border-radius: 2px;
  overflow: hidden;
}

.progress-fill {
  height: 100%;
  background: #2563eb;
  transition: width 0.2s;
}

.task-actions {
  display: flex;
  gap: 0.4rem;
}

.btn-retry {
  background: #1d4ed8;
  color: #fff;
  border: none;
  border-radius: 0.3rem;
  padding: 0.2rem 0.5rem;
  font-size: 0.75rem;
}

.btn-remove {
  background: none;
  border: none;
  color: #666;
  font-size: 0.85rem;
}

.btn-remove:hover {
  color: #fca5a5;
}

.queue-footer {
  padding: 0.5rem 1rem;
}

.btn-link {
  background: none;
  border: none;
  color: #60a5fa;
  font-size: 0.8rem;
  padding: 0;
}

/* On a phone the queue spans the whole width, above the navigation bar */
@media (max-width: 720px) {
  .queue-panel {
    left: 0;
    right: 0;
    width: auto;
    bottom: var(--safe-bottom);
    max-height: 45vh;
  }
}
</style>
