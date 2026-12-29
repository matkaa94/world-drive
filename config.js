// World Drive online services. All values here are PUBLIC (they end up in every player's browser);
// never put passwords, service-account keys or API tokens in this file.
// Empty values = the feature is off and the game works exactly as before (offline-friendly).
window.WD_CONFIG = {
  // Shared OSM tile cache (Cloudflare Worker URL, see cloud/tile-cache/README.md), e.g.
  // 'https://world-drive-tiles.<your-subdomain>.workers.dev'
  tileCache: 'https://world-drive-tiles.world-drive.workers.dev',
  // Bug and player reports (report.js): true once the rules in cloud/firebase/firestore.rules are published. Until then
  // reports wait on the player's device.
  reports: false,
  // Google sign-in + cloud saves (Firebase web app config, see docs/cloud-saves.md). Paste the
  // firebaseConfig object from Firebase console → Project settings → Your apps → Web app.
  // Google sign-in button / One Tap: OAuth "Web client (auto created by Google Service)" of the Firebase
  // project (Google Cloud console → APIs & Services → Credentials). Public, like the Firebase values.
  googleClientId: '137582385259-ca8cnddr8n27t5o8kbio192pdtcpuch7.apps.googleusercontent.com',
  firebase: {
    apiKey: 'AIzaSyAanAXSHrNAdn4mEE0Aw1N45XilJUVuGCU',
    authDomain: 'world-drive-8340c.firebaseapp.com',
    projectId: 'world-drive-8340c',
    storageBucket: 'world-drive-8340c.firebasestorage.app',
    messagingSenderId: '137582385259',
    appId: '1:137582385259:web:229451960a7519f5d9392e',
    // Live multiplayer (live.js): Realtime Database URL from Firebase console → Realtime Database (top of the Data tab).
    // Empty = multiplayer off.
    databaseURL: 'https://world-drive-8340c-default-rtdb.europe-west1.firebasedatabase.app'
  }
};
