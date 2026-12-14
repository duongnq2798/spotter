import { networkInterfaces } from 'node:os';
import { createServer } from 'vite';
import { startRelay } from '../server/nodeRelay';
import { pickLanAddress } from './lan';

/**
 * Runs the relay and the Vite dev server in this one process, so stopping it (Ctrl+C, the IDE's Stop button, or a
 * hard kill) always frees both ports. Separate child processes survived a hard kill on Windows and kept the ports.
 */
const VITE_PORT = 5173;
const RELAY_PORT = 8787;
const host = process.env.SPOTTER_HOST || pickLanAddress(networkInterfaces());
// Vite exposes VITE_* variables from the environment to the page: the Runner uses this for the Spotter link.
process.env.VITE_PUBLIC_ORIGIN = host ? `http://${host}:${VITE_PORT}` : '';

try {
  await startRelay({ port: RELAY_PORT });
} catch (e) {
  const busy = (e as NodeJS.ErrnoException).code === 'EADDRINUSE';
  console.error(busy ? `Port ${RELAY_PORT} is already in use: is another Spotter still running?` : e);
  process.exit(1);
}

const vite = await createServer({ server: { port: VITE_PORT, strictPort: true, host: true } });
try {
  await vite.listen();
} catch (e) {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
}

// Stopping `npm run dev` (or an IDE run configuration) can kill npm without passing the stop on to this process,
// which would keep both ports busy. Exit as soon as the process that started us is gone.
const parent = process.ppid;
setInterval(() => {
  try {
    process.kill(parent, 0);
  } catch {
    process.exit(0);
  }
}, 1000).unref();

console.log('\nSpotter is running.');
console.log(`  Big screen (Runner): http://localhost:${VITE_PORT}/`);
console.log(host
  ? `  Phones on the same Wi-Fi open the Spotter link shown on the big screen (it starts with ${process.env.VITE_PUBLIC_ORIGIN}).`
  : "  No LAN address found: phones cannot join. Set SPOTTER_HOST to this computer's address.");
console.log(`  Relay: ws://localhost:${RELAY_PORT}`);
console.log('  Stop with Ctrl+C.\n');
