const express = require('express');
const cookieParser = require('cookie-parser');
const path = require('path');
require('dotenv').config();

const { uploadsDir } = require('./src/middleware/upload.middleware');

const authRoutes = require('./src/routes/auth.routes');
const profileRoutes = require('./src/routes/profile.routes');
const campaignRoutes = require('./src/routes/campaign.routes');
const applicationRoutes = require('./src/routes/application.routes');
const uploadRoutes = require('./src/routes/upload.routes');
const adminRoutes  = require('./src/routes/admin.routes');
const youtubeAuthRoutes = require('./src/routes/youtube-auth.routes');

const app = express();
const PORT = process.env.PORT || 3001;

// Global Middleware
app.use(express.json());
app.use(cookieParser());
app.use('/uploads', express.static(uploadsDir));

// Modular Network API Routes
app.use('/api/auth', authRoutes);
app.use('/api/profile', profileRoutes);
app.use('/api/campaigns', campaignRoutes);
app.use('/api/creator', applicationRoutes);
app.use('/api/applications', applicationRoutes);
app.use('/api/submissions', applicationRoutes);
app.use('/api/upload', uploadRoutes);
app.use('/api/admin', adminRoutes);
app.use('/auth/youtube', youtubeAuthRoutes);

// View UI Routes
app.get('/dashboard', (req, res) => {
  res.sendFile(path.join(__dirname, 'dashboard.html'));
});

app.get('/creator', (req, res) => {
  res.sendFile(path.join(__dirname, 'creator.html'));
});

app.get('/creator/profile/:id', (req, res) => {
  res.sendFile(path.join(__dirname, 'influencer-profile.html'));
});

app.get('/admin', (req, res) => {
  res.sendFile(path.join(__dirname, 'admin.html'));
});

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'auth.html'));
});

app.use(express.static(path.join(__dirname)));

app.listen(PORT, () => {
  console.log(`Server running cleanly on http://localhost:${PORT}`);
});
