const express = require('express');
const router = express.Router();
const pool = require('../db');
const { authenticateUser } = require('../middleware/auth.middleware');

// Get logged in creator's own applications
router.get(['/applications', '/'], authenticateUser, async (req, res) => {
  if (req.user.role !== 'creator') {
    return res.status(403).json({ error: 'Access denied.' });
  }
  try {
    const apps = await pool.query(
      `SELECT a.*, c.name as "campaignName", c.category as "campaignCategory", 
              c.deliverable as "campaignDeliverable", c.budget as "campaignBudget",
              c.required_mention_from, c.required_mention_to, c.product_image,
              c.description as "campaignDescription", c.brand_id, b.logo_url as "brandLogo",
              b.company_name as "brandName"
       FROM applications a
       JOIN campaigns c ON a.campaign_id = c.id
       JOIN brands b ON c.brand_id = b.id
       WHERE a.influencer_id = $1
       ORDER BY a.created_at DESC`,
      [req.user.id]
    );
    res.json(apps.rows);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch creator applications.' });
  }
});

// Update application status (Accept / Reject)
router.post('/:id/status', authenticateUser, async (req, res) => {
  if (req.user.role !== 'brand') {
    return res.status(403).json({ error: 'Access denied.' });
  }
  const applicationId = req.params.id;
  const { status } = req.body;

  if (!['Accepted', 'Rejected'].includes(status)) {
    return res.status(400).json({ error: 'Invalid status update.' });
  }

  try {
    const appCheck = await pool.query(
      `SELECT a.id, c.brand_id FROM applications a 
       JOIN campaigns c ON a.campaign_id = c.id 
       WHERE a.id = $1`,
      [applicationId]
    );

    if (appCheck.rows.length === 0 || appCheck.rows[0].brand_id !== req.user.id) {
      return res.status(403).json({ error: 'Access denied.' });
    }

    const updated = await pool.query(
      'UPDATE applications SET status = $1 WHERE id = $2 RETURNING *',
      [status, applicationId]
    );

    res.json(updated.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to update application status.' });
  }
});

// Submit a campaign deliverable (supports POST /api/submissions or POST /api/submissions/submissions)
router.post(['/', '/submissions'], authenticateUser, async (req, res) => {
  if (req.user.role !== 'creator') {
    return res.status(403).json({ error: 'Access denied.' });
  }
  const { campaign_id, content_url, caption, reported_mention_from, reported_mention_to } = req.body;
  if (!campaign_id || !content_url) {
    return res.status(400).json({ error: 'Campaign ID and Content URL are required.' });
  }
  try {
    const appCheck = await pool.query(
      'SELECT id FROM applications WHERE campaign_id = $1 AND influencer_id = $2 AND status = \'Accepted\'',
      [campaign_id, req.user.id]
    );
    if (appCheck.rows.length === 0) {
      return res.status(400).json({ error: 'You must have an accepted application to submit content.' });
    }

    const submission = await pool.query(
      `INSERT INTO submissions (campaign_id, influencer_id, content_url, caption, reported_mention_from, reported_mention_to, status)
       VALUES ($1, $2, $3, $4, $5, $6, 'Pending Review') RETURNING *`,
      [
        campaign_id, req.user.id, content_url, caption || '',
        reported_mention_from !== null && reported_mention_from !== undefined && reported_mention_from !== '' ? parseInt(reported_mention_from) : null,
        reported_mention_to !== null && reported_mention_to !== undefined && reported_mention_to !== '' ? parseInt(reported_mention_to) : null
      ]
    );
    res.status(201).json(submission.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to submit content.' });
  }
});

// Get submissions for a campaign (Brand Review View)
router.get(['/campaign/:campaignId', '/submissions/campaign/:campaignId'], authenticateUser, async (req, res) => {
  const campaignId = req.params.campaignId;
  try {
    const subs = await pool.query(
      `SELECT s.*, i.name as "influencerName", i.avatar_url as "influencerAvatar",
              c.required_mention_from, c.required_mention_to
       FROM submissions s
       JOIN influencers i ON s.influencer_id = i.id
       JOIN campaigns c ON s.campaign_id = c.id
       WHERE s.campaign_id = $1
       ORDER BY s.created_at DESC`,
      [campaignId]
    );
    res.json(subs.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch submissions.' });
  }
});

module.exports = router;
