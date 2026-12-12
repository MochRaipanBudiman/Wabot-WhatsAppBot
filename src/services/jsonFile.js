const fs = require('fs');
const path = require('path');

function writeJsonAtomic(filePath, data) {
  const dir = path.dirname(filePath);
  fs.mkdirSync(dir, { recursive: true });
  const content = JSON.stringify(data, null, 2) + '\n';
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;

  try {
    fs.writeFileSync(tmpPath, content, 'utf8');
    fs.renameSync(tmpPath, filePath);
    return true;
  } catch (atomicErr) {
    try {
      if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
    } catch (_) {}
  }

  try {
    fs.writeFileSync(filePath, content, 'utf8');
    return true;
  } catch (err) {
    // Error disk (ENOSPC/permission) tidak boleh menghentikan bot/server.
    console.error(`Gagal menulis ${filePath}: ${err.message}`);
    return false;
  }
}

module.exports = { writeJsonAtomic };
