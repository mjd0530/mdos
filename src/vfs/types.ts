// The virtual filesystem: what the build emits from content/ and the desktop reads.
// Shared by the build plugin (build/content-plugin.ts) and the app (src/vfs/index.ts).

import type { IconName } from '../assets/icons/icons.ts';

interface NodeBase {
  /** Stable, unique id, e.g. "portfolio" or "portfolio/magic-move". */
  id: string;
  /** Label under the icon. */
  name: string;
  /** Override the default icon for this kind. */
  icon?: IconName;
  /** Desktop items only: open by themselves the first time someone visits. */
  opensOnFirstVisit?: boolean;
}

export interface FolderNode extends NodeBase {
  kind: 'folder';
  children: VNode[];
}

/** A Markdown document; opens in Notes. Its content loads only when opened. */
export interface DocNode extends NodeBase {
  kind: 'doc';
  docId: string;
}

export interface AppNode extends NodeBase {
  kind: 'app';
  appId: string;
}

/** Opens an external page (LinkedIn, email). */
export interface LinkNode extends NodeBase {
  kind: 'link';
  href: string;
}

/** A picture (a Sketchbook drawing); opens in Viewer. */
export interface ImageNode extends NodeBase {
  kind: 'image';
  /** Resized display image URL. */
  src: string;
  /** Small thumbnail URL for Files. */
  thumb: string;
  alt: string;
  date?: string;
  description?: string;
}

/** A text file the visitor made (D-044, src/vfs/myFiles.ts); opens in the Text Editor.
 *  Never comes from content/. */
export interface TextNode extends NodeBase {
  kind: 'text';
}

export type VNode =
  FolderNode | DocNode | AppNode | LinkNode | ImageNode | TextNode;

export interface CaseStudyMeta {
  client: string;
  years: string;
  role: string;
  scope: string[];
  summary: string;
  subtitle?: string;
  awards?: string;
}

/** A document as delivered to Notes when opened. */
export interface Doc {
  id: string;
  title: string;
  /** Present for portfolio case studies. */
  caseStudy?: CaseStudyMeta;
  /** Rendered from Mike's own Markdown at build time (trusted content). */
  html: string;
  /** Headings for the in-window table of contents. */
  headings: { id: string; text: string; level: number }[];
}

export const DEFAULT_ICONS: Record<VNode['kind'], IconName> = {
  folder: 'folder',
  doc: 'document',
  app: 'computer',
  link: 'link',
  image: 'image',
  text: 'document',
};
