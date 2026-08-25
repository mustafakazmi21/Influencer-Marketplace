const express = require('express');
const router = express.Router();
const pool = require('../db');
const { authenticateUser } = require('../middleware/auth.middleware');

// Admin-only middleware
function requireAdmin(req, res, next) {
  if (!req.user || !req.user.is_admin) {
    return res.status(403).json({ error: 'Admin access required.' });
  }
  next();
}

// GET all creators (for admin panel)
router.get('/creators', authenticateUser, requireAdmin, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, name, email, avatar_url, category_1, category_2,
              instagram_url, youtube_channel_url,
              instagram_follower_count, youtube_subscriber_count,
              followers, location
       FROM influencers
       ORDER BY name ASC`
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch creators.' });
  }
});

// PUT update Instagram follower count (admin only)
router.put('/creators/:id/instagram-followers', authenticateUser, requireAdmin, async (req, res) => {
  const creatorId = req.params.id;
  const { instagram_follower_count } = req.body;

  if (instagram_follower_count === undefined || instagram_follower_count === null) {
    return res.status(400).json({ error: 'instagram_follower_count is required.' });
  }
  const count = parseInt(instagram_follower_count, 10);
  if (isNaN(count) || count < 0) {
    return res.status(400).json({ error: 'Must be a non-negative integer.' });
  }

  try {
    const result = await pool.query(
      `UPDATE influencers
       SET instagram_follower_count = $1
       WHERE id = $2
       RETURNING id, name, instagram_url, instagram_follower_count`,
      [count, creatorId]
    );
    if (result.rows.length === 0) return res.status(404).json({ error: 'Creator not found.' });
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to update Instagram follower count.' });
  }
});

// PUT promote a user to admin (super-admin use, guard carefully in production)
router.put('/users/:id/make-admin', authenticateUser, requireAdmin, async (req, res) => {
  try {
    await pool.query('UPDATE users SET is_admin = TRUE WHERE id = $1', [req.params.id]);
    res.json({ message: 'User promoted to admin.' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to promote user.' });
  }
});

module.exports = router;
