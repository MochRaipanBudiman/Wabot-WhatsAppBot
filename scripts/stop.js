const fs = require('fs');
const path = require('path');
const http = require('http');
const { execFileSync, spawnSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
const ENV_FILE = path.join(ROOT, '.env');

function readPort() {
  let content = '';
  try {
    content = fs.readFileSync(ENV_FILE, 'utf8');
  } catch (_) {}
  const match = /^UI_PORT\s*=\s*"?(\d+)"?/m.exec(content);
  const port = Number(match ? match[1] : process.env.UI_PORT || 3000);
  return Number.isInteger(port) && port > 0 && port <= 65535 ? port : 3000;
}

function pidsOnPort(port) {
  const pids = new Set();
  if (process.platform === 'win32') {
    try {
      const out = execFileSync('netstat', ['-ano', '-p', 'TCP'], { encoding: 'utf8' });
      for (const line of out.split(/\r?\n/)) {
        if (!/LISTENING/i.test(line)) continue;
        const cols = line.trim().split(/\s+/);
        const local = cols[1] || '';
        const pid = cols[cols.length - 1];
        if (local.endsWith(`:${port}`) && /^\d+$/.test(pid)) pids.add(Number(pid));
      }
    } catch (_) {}
  } else {
    for (const cmd of [
      ['lsof', ['-ti', `tcp:${port}`]],
      ['fuser', ['-n', 'tcp', String(port)]],
    ]) {
      try {
        const out = execFileSync(cmd[0], cmd[1], { encoding: 'utf8' });
        for (const token of out.split(/\s+/)) {
          if (/^\d+$/.test(token)) pids.add(Number(token));
        }
        if (pids.size) break;
      } catch (_) {}
    }
  }
  return [...pids];
}

function readPin() {
  let content = '';
  try {
    content = fs.readFileSync(ENV_FILE, 'utf8');
  } catch (_) {}
  const match = /^UI_PIN\s*=\s*"?([^"\r\n]*)"?/m.exec(content);
  return match ? match[1].trim() : '';
}

function stopBotViaApi(port) {
  return new Promise((resolve) => {
    const pin = readPin();
    const req = http.request(
      {
        host: '127.0.0.1',
        port,
        path: '/api/bot/stop',
        method: 'POST',
        headers: pin ? { 'X-UI-PIN': pin } : {},
        timeout: 3000,
      },
      (res) => {
        res.resume();
        resolve(res.statusCode >= 200 && res.statusCode < 300);
      }
    );
    req.on('timeout', () => req.destroy());
    req.on('error', () => resolve(false));
    req.end();
  });
}

async function main() {
  const port = readPort();
  const botStopped = await stopBotViaApi(port);
  if (botStopped) console.log(`Bot dihentikan lewat API (port ${port}).`);

  const targets = pidsOnPort(port).filter((pid) => pid !== process.pid);

  if (!targets.length) {
    console.log(`Tidak ada proses yang mendengar port ${port}.`);
    return;
  }

  for (const pid of targets) {
    try {
      if (process.platform === 'win32') {
        const res = spawnSync('taskkill', ['/PID', String(pid), '/F'], { encoding: 'utf8' });
        if (res.status !== 0) throw new Error(res.stderr || res.stdout || 'taskkill gagal');
      } else {
        process.kill(pid, 'SIGTERM');
      }
      console.log(`Dashboard port ${port} dihentikan (PID ${pid}).`);
    } catch (err) {
      console.error(`Gagal menghentikan PID ${pid}: ${err.message}`);
      process.exitCode = 1;
    }
  }
}

main().catch((err) => {
  console.error(err.message);
  process.exitCode = 1;
});
