// Bot sengaja hanya bisa dijalankan oleh dashboard (server.js lewat IPC).
// Menjalankan `node src/index.js` langsung akan ditolak.
if (!process.send) {
  console.error('Bot hanya bisa dijalankan melalui dashboard.');
  console.error('Jalankan: npm run ui, lalu klik Start di http://localhost:3000');
  process.exit(1);
}

const client = require('./client');

console.log('Menjalankan bot WhatsApp...');
client.initialize().catch((err) => {
  console.error('Gagal menjalankan bot:', err);
  process.exit(1);
});
