import { findNode } from '../../vfs';
import { defineApp } from '../types';

export interface EditorPayload {
  fileId: string;
}

// Writes the visitor's own text files (D-044). Notes only reads Mike's documents.
export default defineApp<EditorPayload>({
  id: 'editor',
  name: 'Text Editor',
  icon: 'document',
  instances: 'per-document',
  documentKey: (payload) => payload.fileId,
  title: (payload) =>
    (payload && findNode(payload.fileId)?.name) ?? 'Text Editor',
  window: { size: { w: 420, h: 300 }, minSize: { w: 240, h: 160 } },
  load: () => import('./EditorApp'),
});
