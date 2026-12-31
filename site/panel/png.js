// Writes a PNG with a palette of up to 256 colours: one byte for each pixel in place of four. A picture of cards has few colours, and most of
// the others are the soft edges of letters, so it looks the same and is much smaller. Browsers can't write these themselves.
const MOST = 256;
/** The most used ones are the surfaces: they stay as they are. */
const EXACT = 64;
/** Rows read at a time. A long picture is too large to have in memory twice. */
const ROWS = 256;

const CRC = Uint32Array.from({ length: 256 }, (_, n) => { let c = n; for (let i = 0; i < 8; i += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
function chunk(type, data) {
  const made = new Uint8Array(data.length + 12);
  const view = new DataView(made.buffer);
  view.setUint32(0, data.length);
  for (let i = 0; i < 4; i += 1) made[4 + i] = type.charCodeAt(i);
  made.set(data, 8);
  let crc = 0xffffffff;
  for (let i = 4; i < data.length + 8; i += 1) crc = CRC[(crc ^ made[i]) & 255] ^ (crc >>> 8);
  view.setUint32(data.length + 8, ~crc >>> 0);
  return made;
}

const apart = (a, b) => ((a & 255) - (b & 255)) ** 2 + ((a >> 8 & 255) - (b >> 8 & 255)) ** 2 + ((a >> 16 & 255) - (b >> 16 & 255)) ** 2;
/** Which colour of the palette each colour becomes. `counts` says how often each is used. */
export function palette(counts) {
  const all = [...counts.keys()].sort((a, b) => counts.get(b) - counts.get(a));
  let colours = all;
  // After those, the most used ones that are not nearly the same as one that is in. Less strict as long as there is room.
  for (let near = 4; colours.length > MOST; near *= 1.5) {
    colours = [];
    for (const one of all) if ((colours.length < EXACT || !colours.some((other) => apart(one, other) < near)) && colours.push(one) > MOST) break;
  }
  const at = new Map(colours.map((one, i) => [one, i]));
  for (const one of all) if (!at.has(one)) at.set(one, colours.reduce((best, other, i) => (apart(one, other) < apart(one, colours[best]) ? i : best), 0));
  return { colours, at };
}

/** `rows(top, count)` gives the pixels of those rows, each as a number of four bytes: red is the lowest. There is no transparency. */
export async function png(width, height, rows) {
  const counts = new Map();
  for (let top = 0; top < height; top += ROWS) {
    const pixels = rows(top, Math.min(ROWS, height - top));
    for (let i = 0; i < pixels.length;) {
      const one = pixels[i];
      const from = i;
      while (i < pixels.length && pixels[i] === one) i += 1;
      counts.set(one, (counts.get(one) ?? 0) + i - from);
    }
  }
  const { colours, at } = palette(counts);
  const packed = new CompressionStream('deflate');
  const data = new Response(packed.readable).arrayBuffer();
  const writer = packed.writable.getWriter();
  const written = (async () => {
    for (let top = 0; top < height; top += ROWS) {
      const count = Math.min(ROWS, height - top);
      const pixels = rows(top, count);
      // Each row starts with how it is filtered: not.
      const out = new Uint8Array((width + 1) * count);
      let last;
      let index = 0;
      for (let y = 0, i = 0, o = 0; y < count; y += 1) {
        o += 1;
        for (let x = 0; x < width; x += 1) { if (pixels[i] !== last) { last = pixels[i]; index = at.get(last); } out[o++] = index; i += 1; }
      }
      await writer.write(out);
    }
    await writer.close();
  })();
  await written;
  const start = new Uint8Array(13);
  const view = new DataView(start.buffer);
  view.setUint32(0, width);
  view.setUint32(4, height);
  start.set([8, 3], 8);
  return new Blob([
    Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10), chunk('IHDR', start), chunk('PLTE', Uint8Array.from(colours.flatMap((one) => [one & 255, one >> 8 & 255, one >> 16 & 255]))),
    chunk('IDAT', new Uint8Array(await data)), chunk('IEND', new Uint8Array()),
  ], { type: 'image/png' });
}
