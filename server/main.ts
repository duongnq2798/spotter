import { startRelay } from './nodeRelay';

const port = Number(process.env.PORT ?? 8787);
const relay = await startRelay({ port });
console.log(`Spotter relay listening on ws://0.0.0.0:${relay.port}`);
