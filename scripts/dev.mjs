import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const serverDir = path.join(rootDir, 'server');
const youpiDir = path.resolve(rootDir, '../YouPI-PG');

const canConnect = (port, host) =>
  new Promise((resolve) => {
    const s = net.connect({ port, host });
    s.once('connect', () => { s.destroy(); resolve(true); });
    s.once('error', () => resolve(false));
  });

const isPortInUse = async (port) => {
  if ((await canConnect(port, '127.0.0.1')) || (await canConnect(port, '::1'))) return true;
  return new Promise((resolve) => {
    const srv = net.createServer();
    srv.once('error', (err) => resolve(err?.code === 'EADDRINUSE'));
    srv.once('listening', () => srv.close(() => resolve(false)));
    srv.listen(port);
  });
};

const children = [];
const launch = (cmd, args, cwd, label) => {
  const child = spawn(cmd, args, { cwd, stdio: 'inherit' });
  child.on('exit', (code) => {
    if (code && code !== 0) console.error(`[${label}] exited with code ${code}`);
  });
  children.push(child);
  return child;
};

if (fs.existsSync(path.join(youpiDir, 'scripts/dev.js')) && !(await isPortInUse(6100))) {
  console.log('[dev] Starting YouPI-PG payment gateway...');
  launch('node', ['scripts/dev.js'], youpiDir, 'YouPI-PG');
} else {
  console.log('[dev] YouPI-PG already running on :6100');
}

if (fs.existsSync(path.join(serverDir, 'index.js')) && !(await isPortInUse(8787))) {
  console.log('[dev] Starting registration server on :8787...');
  launch('node', ['--env-file=.env', 'index.js'], serverDir, 'ez-server');
} else {
  console.log('[dev] Registration server already running on :8787');
}

const vite = launch('node', ['node_modules/vite/bin/vite.js', ...process.argv.slice(2)], rootDir, 'vite');

const shutdown = () => {
  for (const child of children) {
    if (!child.pid || child.killed) continue;
    try {
      if (process.platform === 'win32') {
        spawn('taskkill', ['/pid', String(child.pid), '/f', '/t'], { stdio: 'ignore' });
      } else {
        child.kill('SIGTERM');
      }
    } catch {}
  }
  process.exit(0);
};

vite.on('exit', (code) => {
  shutdown();
  process.exit(code ?? 0);
});
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
