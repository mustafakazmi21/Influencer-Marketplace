/**
 * Utility: fetch YouTube subscriber count from YouTube Data API v3.
 * Returns an integer or null if unavailable / key not configured.
 */

const https = require('https');

/**
 * Extract a YouTube channel identifier from a URL.
 * Handles:
 *   https://youtube.com/@handle
 *   https://youtube.com/channel/UCxxxxxx
 *   https://youtube.com/c/CustomName
 *   https://youtu.be/...  (video link — skip)
 */
function extractChannelId(url) {
  if (!url) return null;
  const u = url.trim();

  // Already a channel ID: UC...
  const idMatch = u.match(/\/channel\/(UC[\w-]{10,})/);
  if (idMatch) return { type: 'id', value: idMatch[1] };

  // @handle
  const handleMatch = u.match(/\/@([\w.-]+)/);
  if (handleMatch) return { type: 'handle', value: handleMatch[1] };

  // /c/CustomName or /user/Username
  const customMatch = u.match(/\/(?:c|user)\/([\w.-]+)/);
  if (customMatch) return { type: 'handle', value: customMatch[1] };

  return null;
}

/**
 * Fetch subscriber count for a YouTube channel URL.
 * @param {string} channelUrl
 * @returns {Promise<number|null>}
 */
async function fetchYouTubeSubscriberCount(channelUrl) {
  const apiKey = process.env.YOUTUBE_API_KEY;
  if (!apiKey) {
    console.warn('[YouTube] YOUTUBE_API_KEY not set — skipping subscriber fetch.');
    return null;
  }

  const parsed = extractChannelId(channelUrl);
  if (!parsed) return null;

  return new Promise((resolve) => {
    let apiUrl;
    if (parsed.type === 'id') {
      apiUrl = `https://www.googleapis.com/youtube/v3/channels?part=statistics&id=${parsed.value}&key=${apiKey}`;
    } else {
      // forHandle requires forUsername-style (older accounts) or handle search
      apiUrl = `https://www.googleapis.com/youtube/v3/channels?part=statistics&forHandle=${encodeURIComponent(parsed.value)}&key=${apiKey}`;
    }

    https.get(apiUrl, (res) => {
      let data = '';
      res.on('data', chunk => { data += chunk; });
      res.on('end', () => {
        try {
          const json = JSON.parse(data);
          const items = json.items;
          if (!items || items.length === 0) { resolve(null); return; }
          const count = parseInt(items[0].statistics.subscriberCount, 10);
          resolve(isNaN(count) ? null : count);
        } catch {
          resolve(null);
        }
      });
    }).on('error', () => resolve(null));
  });
}

module.exports = { fetchYouTubeSubscriberCount };
