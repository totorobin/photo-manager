import { createApp } from 'vue';
import { createPinia } from 'pinia';
import App from './App.vue';
import router from './router';
import { useConnectionStore } from './stores/connection';

const app = createApp(App);
const pinia = createPinia();
app.use(pinia);
app.use(router);

// Restore FTP config from localStorage before mounting
const conn = useConnectionStore();
conn.loadFromStorage();

app.mount('#app');
