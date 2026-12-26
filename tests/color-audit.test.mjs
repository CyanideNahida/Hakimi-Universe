import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { STAGE_SOURCES } from '../scripts/styles.mjs';

// Multiset of legacy declaration fingerprints. Removing one never buys a different literal.
const baseline = {
  'stage': `
    48248b5872cb 470b871776fd dd5f226d91ea e7f52322d3a3 bae2a5ce244e 97ead7a98783 9e2d7d743302 4d9f9f7b5689
    dc3c853272b7 7f0a5e632e4a ff60ea8c60e9 1924f862402a 72f391795c33 7314886aace2 1bb840d9d954 3f5c1743cd8c
    8b61dc2d3bba ae1593c629d4 2def2c5965ba bd6b2f4c1723 1356742b8109 74a68ec4ce87 3b1909ce897e 42564076e681
    42f65f63f725 4f1ab2831cea aa4aa3310708 bf229164dba6 828d4fbf3eaa 166e9c68ff01 a33befde92ef 654306e25236
    895d3a08e0b0 738ae1de4138 94b30b828946 afbbd9afca0f 7bda403c995d 0af023539dec d1fb5fb981ba 181ca83aceae
    4c8a3bce1e76 e4ed2ad638ca a57056e1a8f3 4ff64ce42588 7f6a7faaa2a3 7692ad6bea1c 01939cbef022 0aaff781775f
    725d1a11e19d
  `,
  'frame': `
    5411b73fc8e0 afa13c7a6855 6329f3d5e8b1 8f4d2ae630d9 5dc762497418 c4880d62fc0c 7a80d651fd55 453281bbda3c
    4d4c3a0d0397 6658c1b73e9e 7b6b2768b9db 4021bd79ca7d b261357d7c59 e0655c10c273 6f43e9df9018 7314cc4ae056
    8e3b49e4ca71 7d8008f731d6 935445471ee6 a8e8ce062324 462c7481dc6b b274b090f3b5 2f948ed38925 b2bde554a9d3
    7ad993c64517 5c39235fab1b 3a04de118994 35810899da58 a4f115a8890e 5d95a86fbeab f33d0865e7ff 1e08dfb91c85
    58029b2c18ac b0ff62da936b aabeaa9f0298 e623bd3dfca5 07b1ac4dd2f5 85958092b8f3 8bbf8f2a3fb3 d01915f02d39
    3e9054f29b54 540542632c3a 77d1c7f6c092 cc581c1de3de 75dae322b4d3 a4a298052f44 6dbaa66e0f03 ca61278ba543
    1b03883a3265 aeea917d3cc6 7b79333a9040 0a1136e6c168 5e80341c5bf2 e2896ac04856 88582c93974e 04637cae3702
    c3f8bf7c2c13 f587aa0fd26c 84d61389ce5a e3222c1d77e2 d72ea833ee51 72045824af8c 6d5f23e8f326 020f01692643
    9d2b12e9ecea
  `,
  'pixel-dither': `
    c71431d9a5d6 c0402a837f45 96efd31ba233 9672aa9618f8 632ff2d6536b ce93d9335da2 47a829d64483 aed0fd6c0437
    1f38e8e1a301 44e04a7bfec7 db3916297082
  `,
};

function scan(css, file) {
  const hits = [];
  const stack = [];
  const source = css.replace(/\/\*[^]*?\*\//g, m => m.replace(/[^\n]/g, ' '));
  for (const match of source.matchAll(/([^{};]*)([{};])/g)) {
    const [, raw, delimiter] = match;
    const part = raw.trim();
    if (delimiter === '{') {
      stack.push(part);
      continue;
    }
    const selector = stack.join(' ');
    if (delimiter === '}') stack.pop();
    if (!part.includes(':') || part.startsWith('--')) continue;
    const value = part.replace(/var\(\s*--[\w-]+\s*,\s*(?:#[\da-f]{3,8}|rgba?\([^)]*\))\s*\)/gi, '');
    const colors = value.match(/#(?:[\da-f]{8}|[\da-f]{6}|[\da-f]{3})\b|\brgba?\([^)]*\)/gi);
    if (!colors) continue;
    if (file === 'pixel-dither' && selector.includes('[data-orbital-element="pixel"]') &&
        selector.includes('.orb-root-terminal') &&
        colors.every(c => /^(?:#fff|#000|#0d2447|#f2f8ff)$/i.test(c))) continue;
    const key = createHash('sha256').update((selector + ' ' + part).replace(/\s+/g, ' ')).digest('hex').slice(0, 12);
    hits.push({ key, line: source.slice(0, match.index + raw.indexOf(part)).split('\n').length, part });
  }
  return hits;
}

test('Audit recognizes literals beside fallbacks and ignores tokens and comments', () => {
  const css = 'a { --x: #abc; /* color: #abc; */ color: var(--x, #fff); background: var(--x,#abc) #abc; ' +
    'fill:#abcdef; stroke:#12345678; color:rgb(1 2 3); color:rgba(1,2,3,.1)}';
  assert.equal(scan(css).length, 5);
});

for (const file of ['stage', 'frame', 'pixel-dither']) {
  const sources = file === 'stage' ? STAGE_SOURCES : [file];
  const css = sources.map(name => readFileSync(new URL('../src/skin-orbit/' + name + '.css', import.meta.url), 'utf8')).join('\n');
  test(file + '.css has no new hardcoded color declarations', () => {
    const remaining = baseline[file].trim().split(/\s+/);
    const additions = [];
    for (const {key, line, part} of scan(css, file)) {
      const index = remaining.indexOf(key);
      if (index < 0) additions.push(file + '.css:' + line + ' ' + part);
      else remaining.splice(index, 1);
    }
    assert.deepEqual(additions, []);
  });
}
