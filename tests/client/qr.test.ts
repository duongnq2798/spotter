import { qrSvg, QR_QUIET_MODULES } from '../../src/client/qr';

const link = 'http://192.168.1.20:5173/spotter.html?room=ABCD';

test('qrSvg returns an <svg> with a viewBox and at least one path or rect', () => {
  const svg = qrSvg(link);
  expect(svg.startsWith('<svg')).toBe(true);
  expect(svg).toMatch(/viewBox="0 0 \d+ \d+"/);
  expect(svg).toMatch(/<path [^>]*d="M/);
});

test('the same text gives the same SVG', () => {
  expect(qrSvg(link)).toBe(qrSvg(link));
});

test('different text gives different SVG', () => {
  expect(qrSvg(link)).not.toBe(qrSvg(link.replace('ABCD', 'WXYZ')));
});

test('dark modules on a white background with a quiet zone of at least 2 modules', () => {
  const svg = qrSvg(link);
  expect(QR_QUIET_MODULES).toBeGreaterThanOrEqual(2);
  expect(svg).toMatch(/<rect fill="#ffffff"/);
  expect(svg).toMatch(/<path fill="#05070c"/);
  // Every dark module starts at least QR_QUIET_MODULES modules in from every edge.
  const size = Number(svg.match(/viewBox="0 0 (\d+)/)![1]);
  const moves = [...svg.matchAll(/M(\d+),(\d+)h(\d+)/g)].map(m => m.slice(1).map(Number));
  const px = moves[0][2];
  for (const [x, y] of moves) {
    expect(Math.min(x, y)).toBeGreaterThanOrEqual(QR_QUIET_MODULES * px);
    expect(Math.max(x, y) + px).toBeLessThanOrEqual(size - QR_QUIET_MODULES * px);
  }
});
