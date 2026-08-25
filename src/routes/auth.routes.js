const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const pool = require('../db');
const { JWT_SECRET } = require('../middleware/auth.middleware');
const { fetchYouTubeSubscriberCount } = require('../utils/youtube');

  // Sign Up
  router.post('/signup', async (req, res) => {
    const {
      email, password, role,
      // Brand fields
      company_name, contact_person,
      // Creator fields
      name, category, category_1, category_2,
      instagram_url,
      youtube_channel_url, youtube_channel_id, youtube_connected,
      youtube_subscriber_count, youtube_refresh_token
    } = req.body;
  
    if (!email || !password || !role) {
      return res.status(400).json({ error: 'Please fill in all required fields.' });
    }
  
    // Creator validation: at least one social link required (Instagram or OAuth YouTube connected)
    if (role === 'creator') {
      const hasInstagram = instagram_url && instagram_url.trim() !== '';
      const hasYouTube = youtube_connected === true || (youtube_channel_url && youtube_channel_url.trim() !== '');
      if (!hasInstagram && !hasYouTube) {
        return res.status(400).json({
          error: 'Please provide at least one social link — Instagram URL or connect your YouTube account.'
        });
      }
    }
  
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
  
      const salt = await bcrypt.genSalt(10);
      const passwordHash = await bcrypt.hash(password, salt);
  
      const userResult = await client.query(
        'INSERT INTO users (email, password_hash, role) VALUES ($1, $2, $3) RETURNING id',
        [email.toLowerCase(), passwordHash, role]
      );
      const userId = userResult.rows[0].id;
  
      if (role === 'brand') {
        await client.query(
          'INSERT INTO brands (id, company_name, contact_person, email) VALUES ($1, $2, $3, $4)',
          [userId, company_name || 'Brand Company', contact_person || 'Contact', email.toLowerCase()]
        );
      } else {
        const c1 = category_1 || category || '';
        const c2 = category_2 || '';
        const igUrl   = instagram_url ? instagram_url.trim() : null;
        const ytUrl   = youtube_channel_url ? youtube_channel_url.trim() : null;
        const ytId    = youtube_channel_id ? youtube_channel_id.trim() : null;
        const ytConn  = youtube_connected === true;
        const ytCount = youtube_subscriber_count !== undefined ? youtube_subscriber_count : null;
        const ytToken = youtube_refresh_token ? youtube_refresh_token.trim() : null;
  
        await client.query(
          `INSERT INTO influencers
             (id, name, email, category, category_1, category_2, instagram_url, youtube_channel_url, 
              youtube_channel_id, youtube_connected, youtube_subscriber_count, youtube_refresh_token, followers)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)`,
          [userId, name || 'Creator Name', email.toLowerCase(), c1 || 'Lifestyle', c1, c2, igUrl, ytUrl,
           ytId, ytConn, ytCount, ytToken, ytCount]
        );
  
        // Also populate legacy columns used elsewhere in the app
        if (igUrl) {
          const handle = igUrl.replace(/^https?:\/\/(www\.)?instagram\.com\/?@?/, '').replace(/\/$/, '');
          await client.query('UPDATE influencers SET instagram = $1 WHERE id = $2', [handle, userId]);
        }
        if (ytUrl) {
          await client.query('UPDATE influencers SET youtube = $1 WHERE id = $2', [ytUrl, userId]);
        }
      }

    await client.query('COMMIT');
    res.status(201).json({ message: 'User registered successfully!' });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Database Signup Error:', err);
    if (err.code === '23505') {
      res.status(400).json({ error: 'Email already exists.' });
    } else {
      res.status(500).json({ error: `Server error during registration: ${err.message}` });
    }
  } finally {
    client.release();
  }
});

// Sign In
router.post('/signin', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: 'Please enter both email and password.' });
  }

  try {
    const userRes = await pool.query('SELECT * FROM users WHERE email = $1', [email.toLowerCase()]);
    if (userRes.rows.length === 0) {
      return res.status(400).json({ error: 'Invalid email or password.' });
    }

    const user = userRes.rows[0];
    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) {
      return res.status(400).json({ error: 'Invalid email or password.' });
    }

    const token = jwt.sign(
      { id: user.id, role: user.role, email: user.email, is_admin: user.is_admin || false },
      JWT_SECRET,
      { expiresIn: '7d' }
    );
    res.cookie('token', token, { httpOnly: true, secure: false, maxAge: 7 * 24 * 60 * 60 * 1000 });
    res.json({ message: 'Sign in successful!', role: user.role, is_admin: user.is_admin || false });
  } catch (err) {
    res.status(500).json({ error: 'Failed to sign in.' });
  }
});

// Sign Out
router.post('/signout', (req, res) => {
  res.clearCookie('token');
  res.json({ message: 'Signed out successfully.' });
});

module.exports = router;
