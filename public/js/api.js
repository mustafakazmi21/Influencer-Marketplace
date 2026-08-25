// ─── Frontend Network Layer ───
const API = {
  // Time conversion helpers
  time: {
    // Converts mm:ss or m:ss string to total seconds, returns null if invalid/empty
    parseMmSs: (str) => {
      if (!str || typeof str !== 'string') return null;
      const clean = str.trim();
      if (!clean) return null;
      const parts = clean.split(':');
      if (parts.length === 1) {
        const sec = parseInt(parts[0], 10);
        return isNaN(sec) ? null : sec;
      }
      if (parts.length === 2) {
        const min = parseInt(parts[0], 10);
        const sec = parseInt(parts[1], 10);
        if (isNaN(min) || isNaN(sec)) return null;
        return (min * 60) + sec;
      }
      return null;
    },
    // Converts total seconds to mm:ss format
    formatMmSs: (totalSec) => {
      if (totalSec === null || totalSec === undefined || isNaN(totalSec)) return null;
      const secNum = parseInt(totalSec, 10);
      const min = Math.floor(secNum / 60);
      const sec = secNum % 60;
      return `${min}:${sec < 10 ? '0' : ''}${sec}`;
    },
    // Formats a range (from, to) into a display string e.g. "0:30 – 1:00" or "Anywhere in the video"
    formatRangeDisplay: (fromSec, toSec) => {
      const fromStr = API.time.formatMmSs(fromSec);
      const toStr = API.time.formatMmSs(toSec);
      if (fromStr && toStr) return `${fromStr} – ${toStr}`;
      if (fromStr) return `From ${fromStr} onwards`;
      if (toStr) return `Until ${toStr}`;
      return 'Anywhere in the video';
    }
  },

  // Auth Services
  auth: {
    signup: (body) => fetch('/api/auth/signup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    }),
    signin: (body) => fetch('/api/auth/signin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    }),
    signout: () => fetch('/api/auth/signout', { method: 'POST' })
  },

  // Profile Services
  profile: {
    me: () => fetch('/api/profile/me'),
    update: (body) => fetch('/api/profile/update', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    })
  },

  // Campaign Services
  campaigns: {
    getAll: () => fetch('/api/campaigns'),
    getOpen: () => fetch('/api/campaigns/open'),
    create: (body) => fetch('/api/campaigns', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    }),
    apply: (campaign_id, pitch) => fetch('/api/campaigns/apply', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ campaign_id, pitch })
    }),
    getApplications: (campaign_id) => fetch(`/api/campaigns/${campaign_id}/applications`)
  },

  // Applications & Submissions Services
  applications: {
    getCreatorApps: () => fetch('/api/creator/applications'),
    getSubmissions: (campaign_id) => fetch(`/api/submissions/campaign/${campaign_id}`),
    updateStatus: (appId, status) => fetch(`/api/applications/${appId}/status`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status })
    }),
    submitDeliverable: (body) => fetch('/api/submissions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    })
  },

  // Upload Service
  upload: async (file) => {
    if (!file) return '';
    const formData = new FormData();
    formData.append('media', file);
    const res = await fetch('/api/upload', {
      method: 'POST',
      body: formData
    });
    if (res.ok) {
      const data = await res.json();
      return data.url;
    }
    return '';
  }
};
