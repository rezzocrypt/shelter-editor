// Runtime asset base: Vite replaces import.meta.env.BASE_URL with vite config base ('./').
// Deriving fetches from it avoids hardcoded '/'-rooted URLs that 404 under a project subpath.
// BASE_URL always ends with '/', so callers pass a slash-less sub-path.
const ASSET_BASE = import.meta.env.BASE_URL;

/** Join the served asset base with a sub-path, e.g. assetUrl('gamedata/atlas'). */
export function assetUrl(path: string): string {
  return `${ASSET_BASE}${path}`;
}
