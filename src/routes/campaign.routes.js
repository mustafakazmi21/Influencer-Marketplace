const express = require('express');
const router = express.Router();
const pool = require('../db');
const { authenticateUser } = require('../middleware/auth.middleware');

// Get all campaigns (brand or general list)
router.get('/', authenticateUser, async (req, res) => {
  try {
    const { id, role } = req.user;
    let query = `
      SELECT c.*, b.company_name as "brandName", b.logo_url as "brandLogo",
             (SELECT COUNT(*) FROM applications WHERE campaign_id = c.id) as "applicantsCount",
             (SELECT COUNT(*) FROM applications WHERE campaign_id = c.id AND status = 'Accepted') as "acceptedCount"
      FROM campaigns c
      JOIN brands b ON c.brand_id = b.id
    `;
    let params = [];

    if (role === 'brand') {
      query += ' WHERE c.brand_id = $1';
      params.push(id);
    }
    query += ' ORDER BY c.created_at DESC';

    const camps = await pool.query(query, params);
    res.json(camps.rows);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch campaigns.' });
  }
});

// Get all open campaigns (Creator view)
router.get('/open', authenticateUser, async (req, res) => {
  try {
    const query = `
      SELECT c.*, b.company_name as "brandName", b.logo_url as "brandLogo",
             b.bio as "brandBio", b.industry as "brandIndustry"
      FROM campaigns c
      JOIN brands b ON c.brand_id = b.id
      WHERE c.status = 'Active'
      ORDER BY c.created_at DESC
    `;
    const camps = await pool.query(query);
    res.json(camps.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch open campaigns.' });
  }
});

// Create campaign
router.post('/', authenticateUser, async (req, res) => {
  if (req.user.role !== 'brand') {
    return res.status(403).json({ error: 'Only brands can create campaigns.' });
  }
  const {
    name, description, product, product_image, deliverable, deadline, category,
    content_guidelines,
    budget,                // optional — null/empty = no cash
    min_followers,         // optional — null = no minimum
    required_mention_from, // optional seconds integer
    required_mention_to,   // optional seconds integer
    products               // optional array [{ name, image }]
  } = req.body;

  const hasCash     = budget && budget.toString().trim() !== '';
  const hasProducts = Array.isArray(products) && products.some(p => p.name && p.name.trim() !== '');
  let compensation_type = 'free';
  if (hasCash && hasProducts)  compensation_type = 'cash_and_products';
  else if (hasCash)            compensation_type = 'cash';
  else if (hasProducts)        compensation_type = 'products';

  try {
    const newCamp = await pool.query(
      `INSERT INTO campaigns
         (brand_id, name, description, product, product_image, deliverable, budget, deadline, category,
          content_guidelines, min_followers, compensation_type, required_mention_from, required_mention_to, status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,'Active') RETURNING *`,
      [
        req.user.id, name, description, product, product_image || null, deliverable,
        hasCash ? budget : null,
        deadline, category,
        content_guidelines || '',
        min_followers ? parseInt(min_followers) : null,
        compensation_type,
        required_mention_from !== null && required_mention_from !== undefined && required_mention_from !== '' ? parseInt(required_mention_from) : null,
        required_mention_to !== null && required_mention_to !== undefined && required_mention_to !== '' ? parseInt(required_mention_to) : null
      ]
    );
    const camp = newCamp.rows[0];

    if (hasProducts) {
      for (const p of products) {
        if (!p.name || !p.name.trim()) continue;
        await pool.query(
          `INSERT INTO campaign_products (campaign_id, product_name, product_image)
           VALUES ($1, $2, $3)`,
          [camp.id, p.name.trim(), p.image || null]
        );
      }
    }

    res.status(201).json({ ...camp, compensation_type });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to create campaign.' });
  }
});

// Close a campaign (brand only)
router.post('/:id/close', authenticateUser, async (req, res) => {
  if (req.user.role !== 'brand') {
    return res.status(403).json({ error: 'Only brands can close campaigns.' });
  }

  const campaignId = req.params.id;

  try {
    const updated = await pool.query(
      `UPDATE campaigns
       SET status = 'Closed'
       WHERE id = $1 AND brand_id = $2
       RETURNING *`,
      [campaignId, req.user.id]
    );

    if (updated.rows.length === 0) {
      return res.status(404).json({ error: 'Campaign not found.' });
    }

    res.json(updated.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to close campaign.' });
  }
});

// Update only the campaign product image (brand only)
router.post('/:id/image', authenticateUser, async (req, res) => {
  if (req.user.role !== 'brand') {
    return res.status(403).json({ error: 'Only brands can edit campaign photos.' });
  }

  const campaignId = req.params.id;
  const { product_image } = req.body;

  if (!product_image || !product_image.toString().trim()) {
    return res.status(400).json({ error: 'product_image is required.' });
  }

  try {
    const updated = await pool.query(
      `UPDATE campaigns
       SET product_image = $1
       WHERE id = $2 AND brand_id = $3
       RETURNING *`,
      [product_image.trim(), campaignId, req.user.id]
    );

    if (updated.rows.length === 0) {
      return res.status(404).json({ error: 'Campaign not found.' });
    }

    res.json(updated.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to update campaign photo.' });
  }
});

// Apply to a campaign
router.post('/apply', authenticateUser, async (req, res) => {
  if (req.user.role !== 'creator') {
    return res.status(403).json({ error: 'Access denied.' });
  }
  const { campaign_id, pitch } = req.body;
  if (!campaign_id) {
    return res.status(400).json({ error: 'Campaign ID is required.' });
  }
  try {
    const inserted = await pool.query(
      `INSERT INTO applications (campaign_id, influencer_id, pitch, status)
       VALUES ($1, $2, $3, 'Pending')
       ON CONFLICT (campaign_id, influencer_id) DO UPDATE SET pitch = $3
       RETURNING *`,
      [campaign_id, req.user.id, pitch || '']
    );
    res.status(201).json(inserted.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to apply to campaign.' });
  }
});

// Get applications for a specific campaign (Brand Side)
router.get('/:id/applications', authenticateUser, async (req, res) => {
  const campaignId = req.params.id;
  try {
    if (req.user.role === 'brand') {
      const campCheck = await pool.query('SELECT brand_id FROM campaigns WHERE id = $1', [campaignId]);
      if (campCheck.rows.length === 0 || campCheck.rows[0].brand_id !== req.user.id) {
        return res.status(403).json({ error: 'Access denied.' });
      }
    }

    const apps = await pool.query(
      `SELECT a.*, i.name as "influencerName", i.avatar_url as "influencerAvatar", 
              i.followers as "influencerFollowers", i.category as "influencerCategory",
              i.category_1 as "influencerCategory1", i.category_2 as "influencerCategory2",
              i.instagram, i.youtube, i.tiktok, i.bio as "influencerBio", i.location as "influencerLocation"
       FROM applications a
       JOIN influencers i ON a.influencer_id = i.id
       WHERE a.campaign_id = $1`,
      [campaignId]
    );
    res.json(apps.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch campaign applications.' });
  }
});

module.exports = router;
