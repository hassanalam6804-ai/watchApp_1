require('dotenv').config();
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const path = require('path');
const { router: watchRoutes } = require('./routes/watches');
const { router: orderRoutes } = require('./routes/orders');
const { router: profileRoutes } = require('./routes/profile');

const app = express();
const PORT = process.env.PORT || 8080;
const MONGODB_URI = process.env.MONGODB;

app.use(cors());
app.use(express.json({ limit: '15mb' }));
app.use(express.urlencoded({ extended: true, limit: '15mb' }));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    dbName: mongoose.connection.name,
    dbState: mongoose.connection.readyState,
  });
});

app.use('/api/watches', watchRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/profile', profileRoutes);

app.use((_req, res) => {
  res.status(404).json({ message: 'Route not found' });
});

async function startServer() {
  if (!MONGODB_URI) {
    console.error('Missing MONGODB connection string in .env');
    process.exit(1);
  }

  try {
    await mongoose.connect(MONGODB_URI);
    console.log(`Connected to MongoDB (${mongoose.connection.name})`);
    app.listen(PORT, '0.0.0.0', () => {
      console.log(`Server listening on http://0.0.0.0:${PORT}`);
    });
  } catch (error) {
    console.error('Failed to connect to MongoDB:', error.message);
    process.exit(1);
  }
}

startServer();
