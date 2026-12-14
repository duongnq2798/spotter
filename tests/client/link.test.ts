import { spotterLink } from '../../src/client/link';

test('the link uses the public origin when one is set', () => {
  expect(spotterLink('http://localhost:5173', 'http://192.168.1.20:5173', 'ABCD'))
    .toBe('http://192.168.1.20:5173/spotter.html?room=ABCD');
});

test('without a public origin the link uses the page origin', () => {
  expect(spotterLink('https://spotter.example', undefined, 'WXYZ')).toBe('https://spotter.example/spotter.html?room=WXYZ');
  expect(spotterLink('https://spotter.example', '', 'WXYZ')).toBe('https://spotter.example/spotter.html?room=WXYZ');
});
