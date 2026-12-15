// Hostinger starts the app with require(), which cannot load an ES-module server
// that uses top-level await. import() can, so this small wrapper starts the real server.
import('./src/index.js').catch((err) => {
  console.error(err);
  process.exit(1);
});
