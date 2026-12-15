import { useSyncExternalStore } from 'react';
import { spriteAtlas, type SpriteAtlasSnapshot } from './spriteLoader';

export function useSpriteAtlas(): SpriteAtlasSnapshot & {
  toggleUsePngSprites: () => void;
  setUsePngSprites: (enabled: boolean) => void;
} {
  const snap = useSyncExternalStore(
    (cb) => spriteAtlas.subscribe(cb),
    () => spriteAtlas.getSnapshot(),
    () => spriteAtlas.getSnapshot(),
  );
  return {
    ...snap,
    toggleUsePngSprites: () => spriteAtlas.toggleUsePngSprites(),
    setUsePngSprites: (enabled: boolean) => spriteAtlas.setUsePngSprites(enabled),
  };
}
