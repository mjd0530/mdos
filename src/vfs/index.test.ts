import { describe, expect, it } from 'vitest';
import { desktop, findNode, loadDoc, menuItems, pathTo } from './index';

// These run against the real content/ folder through the Vite plugin.

describe('the real content', () => {
  it('has the Read Me in the MDOS menu, and no portfolio on the desktop (D-039)', () => {
    expect(menuItems.map((node) => node.name)).toEqual(['Read Me']);
    const names = desktop.children.map((node) => node.name);
    for (const hidden of [
      'Read Me',
      'About Mike',
      'Portfolio',
      'Sketchbook',
      'Resume',
      'Contact',
    ]) {
      expect(names).not.toContain(hidden);
    }
  });

  it('finds nodes and their path from the desktop', () => {
    expect(findNode('desktop/app-weather')).toMatchObject({
      kind: 'app',
      appId: 'weather',
    });
    expect(pathTo('desktop/app-weather').map((n) => n.id)).toEqual([
      'desktop',
      'desktop/app-weather',
    ]);
  });

  it('loads a document lazily', async () => {
    const doc = await loadDoc('readme');
    expect(doc.title).toBe('Read Me');
    expect(doc.html).toContain('playground');
  });

  it('rejects unknown documents', async () => {
    await expect(loadDoc('nope')).rejects.toThrow(/No document/);
  });
});
