import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchFile, openPack } from './pack.js';
import { SCENERY_BYTES } from './stages/index.js';

const file = readFileSync(new URL('../../../assets/reef/world/scenery.bin', import.meta.url));
const pack = openPack(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength));
const models = pack.names.filter((name) => pack.info(name).count);

describe('the scenery file of the reef', () => {
  it('holds whole models: every index points at a vertex inside the stated bounds', () => {
    expect(models.length).toBeGreaterThan(10);
    for (const name of models) {
      const { count, indices, min, span } = pack.info(name);
      const { index, attributes } = pack.build(name);
      expect(index.count, name).toBe(indices);
      expect(indices % 3, name).toBe(0);
      let highest = 0;
      for (const vertex of index.array) highest = Math.max(highest, vertex);
      expect(highest, name).toBeLessThan(count);
      let outside = 0;
      attributes.position.array.forEach((value, i) => {
        if (!(value >= min[i % 3] - 1e-3 && value <= min[i % 3] + span[i % 3] + 1e-3)) outside += 1;
      });
      expect(outside, name).toBe(0);
    }
  });

  it('has the size that the download is told', () => {
    expect(file.length).toBe(SCENERY_BYTES.reef);
  });

  it('has a light version of every model, with fewer triangles', () => {
    for (const name of models.filter((each) => !each.endsWith('Far'))) {
      expect(pack.info(`${name}Far`).indices, name).toBeLessThan(pack.info(name).indices);
    }
  });
});

describe('fetchFile', () => {
  afterEach(() => vi.unstubAllGlobals());
  const url = new URL('https://example.test/scenery.bin');
  const answer = (bytes, announced, status = 200) => new Response(new Uint8Array(bytes), { status, headers: { 'content-length': String(announced) } });

  it('returns the bytes and reports the progress', async () => {
    vi.stubGlobal('fetch', async () => answer([1, 2, 3], 3));
    const shares = [];
    expect([...new Uint8Array(await fetchFile(url, (share) => shares.push(share)))]).toEqual([1, 2, 3]);
    expect(shares.at(-1)).toBe(1);
  });

  it('asks only once when the server announces the compressed size', async () => {
    const fetch = vi.fn(async () => new Response(new Uint8Array([1, 2, 3, 4]), { headers: { 'content-length': '2', 'content-encoding': 'gzip' } }));
    vi.stubGlobal('fetch', fetch);
    const shares = [];
    expect([...new Uint8Array(await fetchFile(url, (share) => shares.push(share), 5))]).toEqual([1, 2, 3, 4]);
    expect(shares).toEqual([0.8]);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it.each([0, 2, 4, 9])('returns exactly the file when told a size of %i', async (about) => {
    vi.stubGlobal('fetch', async () => new Response(new Uint8Array([1, 2, 3, 4]), { headers: { 'content-encoding': 'gzip' } }));
    expect([...new Uint8Array(await fetchFile(url, () => {}, about))]).toEqual([1, 2, 3, 4]);
  });

  it('rejects an error and a file that breaks off', async () => {
    vi.stubGlobal('fetch', async () => answer([], 0, 503));
    await expect(fetchFile(url)).rejects.toThrow('503');
    vi.stubGlobal('fetch', async () => answer([1, 2], 5));
    await expect(fetchFile(url)).rejects.toThrow('2 of 5 bytes');
  });
});
