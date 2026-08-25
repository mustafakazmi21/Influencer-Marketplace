const express = require('express');
const router = express.Router();
const pool = require('../db');
const { authenticateUser } = require('../middleware/auth.middleware');
const { fetchYouTubeSubscriberCount } = require('../utils/youtube');

// Get Current User Profile
router.get('/me', authenticateUser, async (req, res) => {
  try {
    const { id, role, email } = req.user;
    if (role === 'brand') {
      const profileRes = await pool.query('SELECT * FROM brands WHERE id = $1', [id]);
      res.json({ user: { id, role, email }, profile: profileRes.rows[0] });
    } else {
      const profileRes = await pool.query('SELECT * FROM influencers WHERE id = $1', [id]);
      res.json({ user: { id, role, email }, profile: profileRes.rows[0] });
    }
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch profile.' });
  }
});

// Connect YouTube directly (saves connection state immediately)
router.post('/connect-youtube', authenticateUser, async (req, res) => {
  const { id } = req.user;
  const { channelId, channelUrl, subscriberCount, refreshToken } = req.body;
  try {
    const ytCount = subscriberCount !== undefined ? subscriberCount : null;
    await pool.query(
      `UPDATE influencers 
       SET youtube_connected = TRUE, 
           youtube_channel_id = $1, 
           youtube_channel_url = $2,
           youtube = $3, 
           youtube_subscriber_count = $4, 
           youtube_refresh_token = $5,
           followers = $4
       WHERE id = $6`,
      [channelId, channelUrl, channelUrl, ytCount, refreshToken, id]
    );
    res.json({ message: 'YouTube connected successfully!' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to save YouTube connection.' });
  }
});

// Update Profile (creator: no tiktok, no direct follower edit, no subscriber count edit)
router.post('/update', authenticateUser, async (req, res) => {
  const { id, role } = req.user;
  try {
    if (role === 'brand') {
      const { company_name, contact_person, logo_url, industry, website, bio } = req.body;
      await pool.query(
        `UPDATE brands 
         SET company_name = $1, contact_person = $2, logo_url = $3, industry = $4, website = $5, bio = $6 
         WHERE id = $7`,
        [company_name, contact_person, logo_url, industry, website, bio, id]
      );
    } else {
      // Influencer — no tiktok, no direct follower/subscriber count writes (except via verified OAuth session payload)
      const {
        name, category, category_1, category_2,
        instagram_url,
        youtube_connected, youtube_channel_id, youtube_channel_url,
        youtube_subscriber_count, youtube_refresh_token,
        location, avatar_url, bio
      } = req.body;

      const c1 = category_1 || category || '';
      const c2 = category_2 || '';
      const igUrl = instagram_url ? instagram_url.trim() : null;

      // Derive legacy handle columns from URLs
      let igHandle = null;
      if (igUrl) {
        igHandle = igUrl.replace(/^https?:\/\/(www\.)?instagram\.com\/?@?/, '').replace(/\/$/, '') || igUrl;
      }

      if (youtube_connected) {
        const ytUrl = youtube_channel_url ? youtube_channel_url.trim() : null;
        const ytId = youtube_channel_id ? youtube_channel_id.trim() : null;
        const ytCount = youtube_subscriber_count !== undefined ? youtube_subscriber_count : null;
        const ytToken = youtube_refresh_token ? youtube_refresh_token.trim() : null;

        await pool.query(
          `UPDATE influencers 
           SET name = $1, category = $2, category_1 = $3, category_2 = $4,
               instagram_url = $5, instagram = $6,
               youtube_connected = TRUE, youtube_channel_id = $7, youtube_channel_url = $8,
               youtube = $9, youtube_subscriber_count = $10, youtube_refresh_token = $11,
               followers = $10, location = $12, avatar_url = $13, bio = $14
           WHERE id = $15`,
          [name, c1, c1, c2, igUrl, igHandle, ytId, ytUrl, ytUrl, ytCount, ytToken, location, avatar_url, bio, id]
        );
      } else {
        await pool.query(
          `UPDATE influencers 
           SET name = $1, category = $2, category_1 = $3, category_2 = $4,
               instagram_url = $5, instagram = $6,
               location = $7, avatar_url = $8, bio = $9
           WHERE id = $10`,
          [name, c1, c1, c2, igUrl, igHandle, location, avatar_url, bio, id]
        );
      }
    }
    res.json({ message: 'Profile updated successfully!' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to update profile.' });
  }
});

// Public influencer profile (no auth required)
router.get('/influencer/:id', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, name, avatar_url, bio, category, category_1, category_2,
              followers, instagram, youtube, location,
              instagram_url, youtube_channel_url,
              youtube_subscriber_count, instagram_follower_count
       FROM influencers WHERE id = $1`,
      [req.params.id]
    );
    if (result.rows.length === 0) return res.status(404).json({ error: 'Influencer not found.' });
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch influencer profile.' });
  }
});

module.exports = router;
