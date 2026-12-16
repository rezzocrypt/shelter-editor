import type { ItemIcon } from '../../domain/gamedata/visualSchemas.ts';
import { assetUrl } from '../../domain/gamedata/assetBase.ts';

// Pure CSS-background-sprite math for <ItemIcon>: flat 2D crops from the served atlas PNGs
// (public/gamedata/atlas/*.webp), scaled in CSS; no JSX, so it is Node-testable.

/** Where the atlas PNGs are served (mirrors loadVisualAssets' default base). */
export const ATLAS_BASE_URL = assetUrl('gamedata/atlas');

export interface SpriteStyle {
  width: string;
  height: string;
  backgroundImage: string;
  backgroundSize: string;
  backgroundPosition: string;
  backgroundRepeat: 'no-repeat';
}

/** Crop `icon` (native w×h at x,y on an atlas.w×atlas.h sheet) into a size×size box, scaling
 *  each axis independently so bounds fill it; returns CSS values only, no DOM. */
export function spriteStyle(
  icon: ItemIcon,
  atlas: { w: number; h: number },
  size: number,
): SpriteStyle {
  const sx = size / icon.w;
  const sy = size / icon.h;
  return {
    width: `${size}px`,
    height: `${size}px`,
    backgroundImage: `url(${ATLAS_BASE_URL}/${icon.atlas})`,
    backgroundSize: `${atlas.w * sx}px ${atlas.h * sy}px`,
    backgroundPosition: `${-icon.x * sx}px ${-icon.y * sy}px`,
    backgroundRepeat: 'no-repeat',
  };
}
