// World Drive online services. All values here are PUBLIC (they end up in every player's browser);
// never put passwords, service-account keys or API tokens in this file.
// Empty values = the feature is off and the game works exactly as before (offline-friendly).
window.WD_CONFIG = {
  // Shared OSM tile cache (Cloudflare Worker URL, see cloud/tile-cache/README.md), e.g.
  // 'https://world-drive-tiles.<your-subdomain>.workers.dev'
  tileCache: '',
  // Google sign-in + cloud saves (Firebase web app config, see docs/cloud-saves.md). Paste the
  // firebaseConfig object from Firebase console → Project settings → Your apps → Web app.
  firebase: {
    apiKey: 'AIzaSyAanAXSHrNAdn4mEE0Aw1N45XilJUVuGCU',
    authDomain: 'world-drive-8340c.firebaseapp.com',
    projectId: 'world-drive-8340c',
    storageBucket: 'world-drive-8340c.firebasestorage.app',
    messagingSenderId: '137582385259',
    appId: '1:137582385259:web:229451960a7519f5d9392e'
  }
};
