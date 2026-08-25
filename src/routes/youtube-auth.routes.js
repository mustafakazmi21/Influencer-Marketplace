const express = require('express');
const router = express.Router();
const { google } = require('googleapis');
const pool = require('../db');

// Set up OAuth client using credentials from environment variables
function getOAuthClient() {
  return new google.auth.OAuth2(
    process.env.YOUTUBE_CLIENT_ID || 'YOUR_YOUTUBE_CLIENT_ID',
    process.env.YOUTUBE_CLIENT_SECRET || 'YOUR_YOUTUBE_CLIENT_SECRET',
    process.env.YOUTUBE_REDIRECT_URI || 'http://localhost:3001/auth/youtube/callback'
  );
}

// Redirect to Google Consent screen — mounted at /auth/youtube
router.get('/', (req, res) => {
  const oauth2Client = getOAuthClient();
  const authUrl = oauth2Client.generateAuthUrl({
    access_type: 'offline',
    scope: ['https://www.googleapis.com/auth/youtube.readonly'],
    prompt: 'consent'
  });
  res.redirect(authUrl);
});

// OAuth Callback handler
// OAuth callback — mounted at /auth/youtube/callback
router.get('/callback', async (req, res) => {
  const { code } = req.query;
  if (!code) {
    return res.send(`
      <html>
        <body>
          <script>
            window.opener.postMessage({ type: 'YOUTUBE_AUTH_ERROR', error: 'No authorization code received.' }, '*');
            window.close();
          </script>
        </body>
      </html>
    `);
  }

  try {
    const oauth2Client = getOAuthClient();
    const { tokens } = await oauth2Client.getToken(code);
    oauth2Client.setCredentials(tokens);

    // Call channels API to get own details
    const youtube = google.youtube({ version: 'v3', auth: oauth2Client });
    const response = await youtube.channels.list({
      part: 'snippet,statistics',
      mine: true
    });

    const channel = response.data.items && response.data.items[0];
    if (!channel) {
      throw new Error('No YouTube channel found for this account.');
    }

    const channelId = channel.id;
    const channelName = channel.snippet.title;
    const channelUrl = `https://youtube.com/channel/${channelId}`;
    const stats = channel.statistics;
    
    // Handle hidden subscribers count
    let subscriberCount = null;
    let subDisplay = 'Hidden';
    if (!stats.hiddenSubscriberCount) {
      subscriberCount = parseInt(stats.subscriberCount, 10);
      subDisplay = isNaN(subscriberCount) ? 'Hidden' : subscriberCount;
    }

    // Pass the retrieved data back to the parent window
    res.send(`
      <html>
        <body>
          <script>
            window.opener.postMessage({
              type: 'YOUTUBE_AUTH_SUCCESS',
              channelId: ${JSON.stringify(channelId)},
              channelName: ${JSON.stringify(channelName)},
              channelUrl: ${JSON.stringify(channelUrl)},
              subscriberCount: ${JSON.stringify(subscriberCount)},
              subDisplay: ${JSON.stringify(subDisplay)},
              refreshToken: ${JSON.stringify(tokens.refresh_token || null)}
            }, '*');
            window.close();
          </script>
        </body>
      </html>
    `);
  } catch (err) {
    console.error('YouTube OAuth Error:', err);
    res.send(`
      <html>
        <body>
          <script>
            window.opener.postMessage({ type: 'YOUTUBE_AUTH_ERROR', error: ${JSON.stringify(err.message)} }, '*');
            window.close();
          </script>
        </body>
      </html>
    `);
  }
});

module.exports = router;
