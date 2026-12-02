import express from 'express';
import cors from 'cors';
import { config } from './config';
import { connectionRouter } from './routes/connection';
import { albumsRouter } from './routes/albums';
import { infoRouter } from './routes/info';
import { uploadRouter } from './routes/upload';
import { photosRouter, photoServeRouter } from './routes/photos';
import { errorHandler } from './middleware/errorHandler';

const app = express();

app.use(cors());
app.use(express.json());

app.get('/health', (_req, res) => {
  res.json({ ok: true });
});

app.use('/api', connectionRouter);
app.use('/api', albumsRouter);
app.use('/api', infoRouter);
app.use('/api', uploadRouter);
app.use('/api', photosRouter);
app.use('/', photoServeRouter);

app.use(errorHandler);

app.listen(config.port, () => {
  console.log(`photo-manager backend running on http://localhost:${config.port}`);
});
