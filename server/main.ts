import { startRelay } from './nodeRelay';

const port = Number(process.env.PORT ?? 8787);
try {
  const relay = await startRelay({ port });
  console.log(`Spotter relay listening on ws://0.0.0.0:${relay.port}`);
} catch (e) {
  const busy = (e as NodeJS.ErrnoException).code === 'EADDRINUSE';
  console.error(busy ? `Port ${port} is already in use: is another Spotter relay still running?` : e);
  process.exit(1);
}
