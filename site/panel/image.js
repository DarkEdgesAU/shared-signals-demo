// Draws a part of the page as a picture. It goes through what is there and draws each background, border, icon and line of text where the
// browser has put it. The page allows no pictures from elsewhere (see the content security policy), and this needs none.

import { png } from './png.js';

const number = (value) => Number.parseFloat(value) || 0;
/** Browsers refuse a canvas that is too large, so a long picture is drawn less finely. */
const LONGEST = 32_000;
const MOST = 100_000_000;

function box(ctx, el, cs, { left, top, width, height }) {
  const radius = cs.borderTopLeftRadius.endsWith('%') ? (Math.min(width, height) * number(cs.borderTopLeftRadius)) / 100 : Math.min(number(cs.borderTopLeftRadius), width / 2, height / 2);
  const [t, r, b, l] = ['Top', 'Right', 'Bottom', 'Left'].map((side) => number(cs[`border${side}Width`]));
  const shape = (x, y, w, h, round) => { ctx.beginPath(); ctx.roundRect(x, y, Math.max(0, w), Math.max(0, h), Math.max(0, round)); };
  ctx.save();
  shape(left, top, width, height, radius);
  ctx.clip();
  ctx.fillStyle = cs.backgroundColor;
  ctx.fillRect(left, top, width, height);
  for (const [size, colour, x, y, w, h] of [
    [t, cs.borderTopColor, left, top, width, t], [r, cs.borderRightColor, left + width - r, top, r, height], [b, cs.borderBottomColor, left, top + height - b, width, b], [l, cs.borderLeftColor, left, top, l, height],
  ]) if (size) { ctx.fillStyle = colour; ctx.fillRect(x, y, w, h); }
  ctx.restore();
  // The straight edges above leave the corners open.
  if (t && radius && t === r) { shape(left + t / 2, top + t / 2, width - t, height - t, radius - t / 2); ctx.strokeStyle = cs.borderTopColor; ctx.lineWidth = t; ctx.save(); ctx.beginPath(); ctx.rect(left + l, top, width - l, height); ctx.clip(); shape(left + t / 2, top + t / 2, width - t, height - t, radius - t / 2); ctx.stroke(); ctx.restore(); }
}

function icon(ctx, svg, cs, { left, top, width }) {
  const inset = number(cs.paddingLeft);
  ctx.save();
  ctx.translate(left + inset, top + inset);
  ctx.scale((width - 2 * inset) / 24, (width - 2 * inset) / 24);
  Object.assign(ctx, { strokeStyle: cs.stroke, lineWidth: number(cs.strokeWidth), lineCap: 'round', lineJoin: 'round' });
  ctx.stroke(new Path2D(svg.firstChild.getAttribute('d')));
  ctx.restore();
}

/** Each line of a text, as the browser broke it. */
function* linesOf(node) {
  const range = document.createRange();
  range.selectNodeContents(node);
  if (range.getClientRects().length === 1 && !node.data.includes('\n')) return void (yield { text: node.data, rect: range.getBoundingClientRect() });
  let current;
  let at = 0;
  for (const character of node.data) {
    range.setStart(node, at);
    range.setEnd(node, (at += character.length));
    const rect = range.getClientRects()[0];
    if (!rect?.width) continue;
    if (current && Math.abs(current.rect.top - rect.top) < 2) current.text += character;
    else {
      if (current) yield current;
      current = { text: character, rect };
    }
  }
  if (current) yield current;
}

function draw(ctx, el, origin) {
  const cs = getComputedStyle(el);
  const rect = el.getBoundingClientRect();
  if (cs.display === 'none' || !rect.width || !rect.height) return;
  const place = (r) => ({ left: r.left - origin.left, top: r.top - origin.top, width: r.width, height: r.height });
  if (cs.display === 'inline') for (const one of el.getClientRects()) box(ctx, el, cs, place(one));
  else box(ctx, el, cs, place(rect));
  if (el.localName === 'svg') return icon(ctx, el, cs, place(rect));
  for (const child of el.childNodes) {
    if (child.nodeType === Node.ELEMENT_NODE) draw(ctx, child, origin);
    if (child.nodeType !== Node.TEXT_NODE || !child.data.trim()) continue;
    ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    ctx.letterSpacing = cs.letterSpacing === 'normal' ? '0px' : cs.letterSpacing;
    ctx.fillStyle = cs.color;
    for (const { text, rect: at } of linesOf(child)) {
      const { left, top, height } = place(at);
      const { fontBoundingBoxAscent: up, fontBoundingBoxDescent: down } = ctx.measureText(text);
      ctx.fillText(text, left, top + (height - up - down) / 2 + up);
    }
  }
}

/** A picture of `el`, as a PNG. A small one takes a moment longer. Not for the clipboard: a browser writes that anew. */
export async function picture(el, small) {
  await document.fonts.ready;
  const origin = el.getBoundingClientRect();
  const scale = Math.min(2, LONGEST / origin.height, Math.sqrt(MOST / (origin.width * origin.height)));
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(origin.width * scale);
  canvas.height = Math.ceil(origin.height * scale);
  const ctx = canvas.getContext('2d');
  ctx.scale(scale, scale);
  draw(ctx, el, origin);
  if (small) return png(canvas.width, canvas.height, (top, count) => new Uint32Array(ctx.getImageData(0, top, canvas.width, count).data.buffer));
  return new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('It is too large to draw'))), 'image/png'));
}
