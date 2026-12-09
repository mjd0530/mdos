/// <reference types="vite/client" />

/** package.json version, injected at build time (vite.config.ts). */
declare const __APP_VERSION__: string;

/** Built from content/ by build/content-plugin.ts. */
declare module 'virtual:vfs' {
  import type { Doc, FolderNode, VNode } from './vfs/types';
  export const tree: FolderNode;
  export const menu: VNode[];
  export const docLoaders: Record<string, () => Promise<{ default: Doc }>>;
}

/** The music player's library, built from content/music/ (build/music.ts, D-034). */
declare module 'virtual:music' {
  import type { Album } from './music/types';
  export const albums: Album[];
}
