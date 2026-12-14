import { spawn, type ChildProcess } from 'node:child_process';
import { networkInterfaces } from 'node:os';
import { pickLanAddress } from './lan';

const VITE_PORT = 5173;
const RELAY_PORT = 8787;
const host = process.env.SPOTTER_HOST || pickLanAddress(networkInterfaces());
const publicOrigin = host ? `http://${host}:${VITE_PORT}` : '';

const children: ChildProcess[] = [];
const stopAll = (code = 0) => {
  for (const c of children) if (!c.killed) c.kill();
  process.exit(code);
};
const run = (args: string[], env: NodeJS.ProcessEnv = {}) => {
  // One command string with shell: true, so npx resolves on Windows without Node's args-with-shell warning.
  const child = spawn(`npx ${args.join(' ')}`, { stdio: 'inherit', shell: true, env: { ...process.env, ...env } });
  child.on('exit', code => {
    if (code !== 0 && code !== null) stopAll(code);
  });
  children.push(child);
};
process.on('SIGINT', () => stopAll());
process.on('SIGTERM', () => stopAll());

run(['tsx', 'server/main.ts'], { PORT: String(RELAY_PORT) });
run(['vite', '--port', String(VITE_PORT), '--strictPort'], { VITE_PUBLIC_ORIGIN: publicOrigin });

console.log('\nSpotter is running.');
console.log(`  Big screen (Runner): http://localhost:${VITE_PORT}/`);
console.log(host
  ? `  Phones on the same Wi-Fi open the Spotter link shown on the big screen (it starts with ${publicOrigin}).`
  : "  No LAN address found: phones cannot join. Set SPOTTER_HOST to this computer's address.");
console.log('  Stop with Ctrl+C.\n');
