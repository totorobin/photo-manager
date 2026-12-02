import { createRouter, createWebHistory } from 'vue-router';
import ConnectView from '@/views/ConnectView.vue';
import HomeView from '@/views/HomeView.vue';
import AlbumView from '@/views/AlbumView.vue';
import UploadView from '@/views/UploadView.vue';
import { useConnectionStore } from '@/stores/connection';

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', name: 'home', component: HomeView },
    { path: '/connect', name: 'connect', component: ConnectView },
    { path: '/album/:id(.*)', name: 'album', component: AlbumView },
    { path: '/album/:id(.*)/upload', name: 'upload', component: UploadView },
  ],
});

router.beforeEach(async (to) => {
  const conn = useConnectionStore();
  if (to.name !== 'connect') {
    await conn.checkStatus();
    if (!conn.isConnected) return { name: 'connect' };
  }
});

export default router;
