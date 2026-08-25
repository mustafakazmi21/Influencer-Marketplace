const express = require('express');
const router = express.Router();
const { upload } = require('../middleware/upload.middleware');

router.post('/', upload.single('media'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'No file uploaded.' });
  }
  const fileUrl = '/uploads/' + req.file.filename;
  res.json({ url: fileUrl });
});

module.exports = router;
