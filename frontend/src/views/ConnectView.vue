<template>
  <div class="connect-view">
    <div class="connect-card">
      <h1>Connect to FTP Server</h1>
      <ConnectionForm />
    </div>
  </div>
</template>

<script setup lang="ts">
import ConnectionForm from '@/components/connection/ConnectionForm.vue';
</script>

<style scoped>
.connect-view {
  display: flex;
  justify-content: center;
  align-items: center;
  min-height: 60vh;
}

.connect-card {
  background: #1a1a1a;
  border: 1px solid #333;
  border-radius: 0.75rem;
  padding: 2rem;
  width: 100%;
  max-width: 480px;
}

h1 {
  margin-bottom: 1.5rem;
  font-size: 1.4rem;
}
</style>
