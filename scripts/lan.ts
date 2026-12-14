import type { NetworkInterfaceInfo } from 'node:os';

const WIFI = /wi-?fi|wlan|wireless/i;

/** This computer's address on the local network, preferring a Wi-Fi adapter; null when there is none. */
export function pickLanAddress(ifaces: NodeJS.Dict<NetworkInterfaceInfo[]>): string | null {
  const candidates: Array<{ name: string; address: string }> = [];
  for (const [name, list] of Object.entries(ifaces)) {
    for (const i of list ?? []) {
      if (i.family !== 'IPv4' || i.internal || i.address.startsWith('169.254.')) continue;
      candidates.push({ name, address: i.address });
    }
  }
  return (candidates.find(c => WIFI.test(c.name)) ?? candidates[0])?.address ?? null;
}
