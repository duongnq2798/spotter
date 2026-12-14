import type { NetworkInterfaceInfo } from 'node:os';
import { pickLanAddress } from '../../scripts/lan';

const v4 = (address: string, internal = false) => ({ address, family: 'IPv4', internal }) as NetworkInterfaceInfo;
const v6 = (address: string) => ({ address, family: 'IPv6', internal: false }) as NetworkInterfaceInfo;

test('prefers a Wi-Fi adapter over a virtual Ethernet one', () => {
  expect(pickLanAddress({ 'Ethernet 3': [v4('192.168.56.1')], 'Wi-Fi': [v6('fe80::1'), v4('192.168.98.217')] }))
    .toBe('192.168.98.217');
});

test('skips loopback and link-local addresses', () => {
  expect(pickLanAddress({ lo: [v4('127.0.0.1', true)], eth0: [v4('169.254.3.4'), v4('10.0.0.7')] })).toBe('10.0.0.7');
});

test('returns null when there is no LAN address', () => {
  expect(pickLanAddress({ lo: [v4('127.0.0.1', true)] })).toBeNull();
});
