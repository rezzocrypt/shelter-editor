import { faceNameFor, type RenderableDweller, type Rgb } from './dwellerAppearance.ts';

// Stable cache key for rendered appearance: identical looks share one thumbnail render. Pure
// (no Pixi/DOM). The face is keyed by its rendered piece name (faceNameFor), not the raw
// happiness value, so 80 and 90 collapse to one key.

const colorKey = (c?: Rgb): string => (c ? `${c.r},${c.g},${c.b}` : '-');

/** Build the appearance key from everything that affects the rendered figure. */
export function dwellerThumbnailKey(d: RenderableDweller): string {
  return [
    d.gender,
    d.isChild ? 'child' : 'adult',
    d.outfitName ?? '-',
    d.hairName ?? '-',
    d.facialHair ?? '-',
    faceNameFor(d),
    colorKey(d.skinColor),
    colorKey(d.hairColor),
    colorKey(d.outfitColor),
  ].join('|');
}
