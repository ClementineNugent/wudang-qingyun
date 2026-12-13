import { afterEach, describe, expect, it } from 'vitest';
import type { Canvas2DContextLike, CanvasGradientLike, CanvasSurfaceLike } from '../index';
import { buildPostcardConfig, create3DPostcardExhibit } from '../mesh3d';

function createMockCanvasSurface(): CanvasSurfaceLike {
  const grad: CanvasGradientLike = { addColorStop() {} };
  const ctx: Canvas2DContextLike = {
    fillStyle: '#000000',
    strokeStyle: '#000000',
    lineWidth: 1,
    lineCap: 'butt',
    lineJoin: 'miter',
    font: '16px serif',
    textAlign: 'center',
    textBaseline: 'middle',
    globalAlpha: 1,
    shadowColor: 'transparent',
    shadowBlur: 0,
    shadowOffsetX: 0,
    shadowOffsetY: 0,
    save() {},
    restore() {},
    translate() {},
    rotate() {},
    scale() {},
    beginPath() {},
    closePath() {},
    moveTo() {},
    lineTo() {},
    arc() {},
    arcTo() {},
    quadraticCurveTo() {},
    bezierCurveTo() {},
    rect() {},
    clip() {},
    fill() {},
    stroke() {},
    fillRect() {},
    strokeRect() {},
    setLineDash() {},
    fillText() {},
    measureText(text: string) {
      return { width: Array.from(text).length * 24 };
    },
    createLinearGradient() {
      return grad;
    },
    createRadialGradient() {
      return grad;
    },
    createPattern() {
      return null;
    },
    drawImage() {},
    createImageData(sw: number, sh: number) {
      return { width: sw, height: sh, data: new Uint8ClampedArray(sw * sh * 4) };
    },
    putImageData() {},
  };

  return {
    width: 1440,
    height: 960,
    getContext(id: '2d') {
      return id === '2d' ? ctx : null;
    },
  };
}

describe('shichen mesh3d entry point', () => {
  const originalDocument = globalThis.document;

  afterEach(() => {
    if (originalDocument === undefined) {
      delete (globalThis as { document?: Document }).document;
    } else {
      globalThis.document = originalDocument;
    }
  });

  it('builds a deterministic postcard config for a motif', () => {
    const cfg = buildPostcardConfig('zixiao_music', ['taiji_cloud'], 1771392000000, '清');
    expect(cfg.motif?.id).toBe('zixiao_music');
    expect(cfg.paletteId).toBe('peacock');
    expect(cfg.sealChar).toBe('清');
    expect(cfg.unlockedWonders).toEqual(['taiji_cloud']);
    expect(cfg.daoist?.ke100Num).toBeGreaterThanOrEqual(1);
  });

  it('creates a 3D postcard exhibit group safely with or without DOM canvas', () => {
    const headless = create3DPostcardExhibit('jinding_dawn');
    expect(headless.userData.isPostcardExhibit).toBe(true);
    expect(headless.children.length).toBe(5);

    globalThis.document = {
      createElement: () => createMockCanvasSurface(),
    } as unknown as Document;

    let redrawn = 0;
    const exhibit = create3DPostcardExhibit(
      'jinding_dawn',
      () => ['xuanwu_summit'],
      () => {
        redrawn += 1;
      },
      () => ({ motifId: 'jinding_dawn', sealChar: '玄' }),
    );
    expect(exhibit.userData.isPostcardExhibit).toBe(true);
    expect(exhibit.children.length).toBe(5);
    expect(redrawn).toBe(1);
    exhibit.userData.updateMotif('taizipo_redwall');
    expect(redrawn).toBe(2);
    exhibit.userData.markDisposed();
    exhibit.userData.repaint();
    expect(redrawn).toBe(2);
  });
});
