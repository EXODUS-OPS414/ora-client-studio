// Geometry of the studio whiteboard. Pure, so the board and the pages that show it agree on
// where everything sits and how big it is.

export const SURFACE = { w: 2400, h: 1600 };
export const NOTE_WIDTH = { text: 300, image: 340 };
export const MIN_WIDTH = 160;
export const MAX_WIDTH = 760;
const CELL = { w: 360, h: 340 };

export const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

// Where an item sits. Items pinned before the board had positions are laid out in reading order.
export function positionOf(note, index) {
  const x = Number(note?.pos_x);
  const y = Number(note?.pos_y);
  if (note?.pos_x !== null && note?.pos_x !== undefined && Number.isFinite(x) && Number.isFinite(y)) return { x, y };
  return { x: 40 + (index % 5) * CELL.w, y: 40 + Math.floor(index / 5) * CELL.h };
}

export const widthOf = (note) =>
  clamp(Number(note?.width) || (note?.imageUrl ? NOTE_WIDTH.image : NOTE_WIDTH.text), MIN_WIDTH, MAX_WIDTH);

export const zOf = (note) => Number(note?.z) || 1;

// A free spot for something new, in reading order across the surface.
export function nextSpot(notes = []) {
  const index = notes.length;
  return {
    x: 40 + (index % 5) * CELL.w,
    y: 40 + Math.floor(index / 5) * CELL.h,
    width: NOTE_WIDTH.image,
    z: notes.reduce((max, note) => Math.max(max, zOf(note)), 0) + 1,
  };
}