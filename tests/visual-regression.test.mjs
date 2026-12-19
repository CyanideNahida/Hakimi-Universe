import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { crc32, deflateSync } from 'node:zlib';
import { decodePngRgba, computeDHash, hammingDistance, compareHashSets } from '../scripts/visual-regression.mjs';

function chunk(type, data) {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length);
  out.write(type, 4);
  data.copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, -4)), out.length - 4);
  return out;
}

function fixture(channels) {
  const width = 19, height = 10;
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width);
  header.writeUInt32BE(height, 4);
  header[8] = 8;
  header[9] = channels === 3 ? 2 : 6;
  const rgba = Buffer.alloc(width * height * 4, 255);
  const rows = [];
  let above = [];
  for (let y = 0; y < height; y++) {
    const row = [];
    const filter = y % 5;
    rows.push(filter);
    for (let x = 0; x < width * channels; x++) {
      const v = (y * 73 + x * 97 + y * x) % 256;
      rgba[4 * (y * width + Math.floor(x / channels)) + x % channels] = v;
      const a = row[x - channels] ?? 0, b = above[x] ?? 0, c = above[x - channels] ?? 0;
      const p = a + b - c;
      const nearest = [a, b, c].sort((u, v) => Math.abs(p - u) - Math.abs(p - v))[0];
      rows.push(v - [0, a, b, Math.floor((a + b) / 2), nearest][filter]);
      row.push(v);
    }
    above = row;
  }
  const data = deflateSync(Buffer.from(rows));
  const png = Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), chunk('IHDR', header),
    chunk('IDAT', data.subarray(0, 7)), chunk('IDAT', data.subarray(7)), chunk('IEND', Buffer.alloc(0))]);
  return { png, rgba, width, height };
}

for (const channels of [3, 4]) {
  test('PNG filters 0–4 and split IDAT, channels=' + channels, () => {
    const { png, ...expected } = fixture(channels);
    assert.deepEqual(decodePngRgba(png), expected);
    png[45] ^= 1;
    assert.throws(() => decodePngRgba(png), /Corrupt/);
  });
}

test('64-bit dHash tolerates brightness and detects reversed gradients', () => {
  function gradient(brightness, reverse) {
    const pixels = Buffer.alloc(90 * 80 * 4);
    for (let i = 0; i < pixels.length; i += 4) {
      const x = i / 4 % 90;
      pixels.set([brightness, brightness + 2 * (reverse ? 89 - x : x), 10, 255], i);
    }
    return computeDHash(pixels, 90, 80);
  }
  const hash = gradient(0, false);
  assert.match(hash, /^[0-9a-f]{16}$/);
  assert.equal(hammingDistance(hash, gradient(0, false)), 0);
  assert.ok(hammingDistance(hash, gradient(10, false)) <= 4);
  assert.equal(hammingDistance(hash, gradient(0, true)), 64);
});

test('Hash comparison includes threshold ties, added and missing scenes', () => {
  const baseline = { a: '0000000000000000' }, current = { a: 'ff00000000000000' };
  assert.deepEqual(compareHashSets(baseline, current), { ok: true, maxDistance: 8,
    entries: [{ name: 'a', baseline: baseline.a, current: current.a, distance: 8, pass: true }] });
  assert.equal(compareHashSets(baseline, current, 7).ok, false);
  assert.equal(compareHashSets(baseline, { b: current.a }, 64).ok, false);
});

test('Real Settings Orbit PNG decodes and hashes', () => {
  const file = new URL('../docs/screenshots/settings-orbit.png', import.meta.url);
  const { rgba, width, height } = decodePngRgba(fs.readFileSync(file));
  assert.match(computeDHash(rgba, width, height), /^[0-9a-f]{16}$/);
});

test('repository baseline covers every PNG and rejects missing or changed scenes', () => {
  assert.ok(fs.existsSync('visual-baseline.json'));
  const baseline = JSON.parse(fs.readFileSync('visual-baseline.json', 'utf8'));
  const dir = 'docs/screenshots/';
  const current = {};
  for (const name of fs.readdirSync(dir).filter(n => /\.png$/i.test(n))) {
    const { rgba, width, height } = decodePngRgba(fs.readFileSync(dir + name));
    current[name] = computeDHash(rgba, width, height);
  }
  assert.ok(compareHashSets(baseline, current).ok);
  const name = Object.keys(current)[0];
  current[name] = [...baseline[name]].map(c => (15 - parseInt(c, 16)).toString(16)).join('');
  assert.equal(compareHashSets(baseline, current).ok, false);
  delete current[name];
  assert.equal(compareHashSets(baseline, current).ok, false);
});
