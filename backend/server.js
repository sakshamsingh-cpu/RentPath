import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import authRoutes from './routes/authRoutes.js';
import landlordRoutes from './routes/landlordRoutes.js';
import { verifyDbConnection } from './config/db.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '.env') });

const app = express();
const PORT = Number(process.env.AUTH_PORT || 4000);

app.use(cors());
app.use(express.json());

app.get('/api/health', (_, res) => {
  res.json({ success: true, message: 'Auth API is running.' });
});

app.use('/api/auth', authRoutes);
app.use('/api/landlord', landlordRoutes);

app.use((err, _req, res, _next) => {
  console.error('[Auth API] Unhandled error:', err);
  res.status(500).json({ success: false, message: 'Internal server error.' });
});

verifyDbConnection()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`[Auth API] running on http://localhost:${PORT}`);
    });
  })
  .catch((error) => {
    console.error('[Auth API] Could not connect to MySQL:', error.message);
    process.exit(1);
  });
