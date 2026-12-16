// World Drive online services. All values here are PUBLIC (they end up in every player's browser);
// never put passwords, service-account keys or API tokens in this file.
// Empty values = the feature is off and the game works exactly as before (offline-friendly).
window.WD_CONFIG = {
  // Shared OSM tile cache (Cloudflare Worker URL, see cloud/tile-cache/README.md), e.g.
  // 'https://world-drive-tiles.<your-subdomain>.workers.dev'
  tileCache: '',
  // Google sign-in + cloud saves (Firebase web app config, see docs/cloud-saves.md). Paste the
  // firebaseConfig object from Firebase console → Project settings → Your apps → Web app.
  firebase: null
  // firebase: { apiKey: '…', authDomain: '…firebaseapp.com', projectId: '…', appId: '…' }
};
