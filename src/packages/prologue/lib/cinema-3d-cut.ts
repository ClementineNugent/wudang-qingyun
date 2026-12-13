/**
 * Live Real-Time 3D Cinema Fly-Through Cut (Cut 3 · 「叁 · 飞掠紫霄」).
 * Temporarily pilots the shared main Three.js camera along a dramatic low-to-high
 * crane arc over Zixiao Imperial Plaza & Main Hall, coordinates scene state cleanly
 * via the injected `LiveCutPort`, renders into an offscreen 4x MSAA WebGLRenderTarget
 * for seamless Ink-Wipe compositing, and restores every renderer & camera property in `finally`.
 */

import * as THREE from 'three';
import { clamp01, easeInOut } from './edit-timeline';
import type {
  Cinema3DCutOptions,
  Cinema3DCutRenderArgs,
  Cinema3DCutRenderer,
  Cut3CurveSample,
} from './types';

/**
 * Sample the Cut-3 crane spline position, look target, FOV, and sun elevation at progress `u` (`0..1`).
 */
export function sampleCinema3DCutCurve(u: number): Cut3CurveSample {
  const s = easeInOut(clamp01(u));
  const arc = Math.sin(s * Math.PI);
  return {
    s,
    pos: [
      THREE.MathUtils.lerp(-4.4, 3.8, s),
      THREE.MathUtils.lerp(4.95, 9.85, s) - arc * 0.45,
      THREE.MathUtils.lerp(-68.2, -79.4, s),
    ],
    look: [THREE.MathUtils.lerp(0.65, -0.55, s), THREE.MathUtils.lerp(7.95, 10.85, s), -95.12],
    fov: THREE.MathUtils.lerp(56.0, 44.0, s),
    sunElev: THREE.MathUtils.lerp(0.5, 0.62, s),
  };
}

export function createCinema3DCutRenderer({
  renderer,
  scene,
  camera,
  liveCutPort = null,
}: Cinema3DCutOptions): Cinema3DCutRenderer {
  let rt: THREE.WebGLRenderTarget | null = null;
  let rtW = 0;
  let rtH = 0;

  const savedPos = new THREE.Vector3();
  const savedQuat = new THREE.Quaternion();
  const savedViewport = new THREE.Vector4();
  const savedScissor = new THREE.Vector4();
  const sizeScratch = new THREE.Vector2();
  const curPos = new THREE.Vector3();
  const curLook = new THREE.Vector3();

  function ensureTarget(): THREE.WebGLRenderTarget | null {
    if (!renderer) return null;
    const size = renderer.getDrawingBufferSize(sizeScratch);
    const w = Math.max(320, Math.min(1440, Math.round(size.x * 0.85)));
    const h = Math.max(180, Math.min(810, Math.round(size.y * 0.85)));
    if (rt && rtW === w && rtH === h) return rt;
    rt?.dispose();
    rt = new THREE.WebGLRenderTarget(w, h, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      type: THREE.UnsignedByteType,
      colorSpace: THREE.SRGBColorSpace,
      samples: renderer.capabilities?.isWebGL2 ? 4 : 0,
      depthBuffer: true,
      stencilBuffer: false,
    });
    rtW = w;
    rtH = h;
    return rt;
  }

  function warm(): void {
    liveCutPort?.ensureReady?.();
  }

  function renderCut({ u, t, dt }: Cinema3DCutRenderArgs): THREE.Texture | null {
    if (!renderer || !scene || !camera) return null;
    const target = ensureTarget();
    if (!target) return null;

    liveCutPort?.ensureReady?.();

    const sample = sampleCinema3DCutCurve(u);
    curPos.set(sample.pos[0], sample.pos[1], sample.pos[2]);
    curLook.set(sample.look[0], sample.look[1], sample.look[2]);

    // Snapshot full camera and renderer framebuffer state prior to Cut-3 override
    savedPos.copy(camera.position);
    savedQuat.copy(camera.quaternion);
    const savedFov = camera.fov;
    const savedAspect = camera.aspect;
    const prevTarget = renderer.getRenderTarget();
    renderer.getViewport(savedViewport);
    renderer.getScissor(savedScissor);
    const savedScissorTest = renderer.getScissorTest();

    try {
      camera.aspect = rtW / Math.max(1, rtH);
      camera.position.copy(curPos);
      camera.lookAt(curLook);
      camera.fov = sample.fov;
      camera.updateProjectionMatrix();

      liveCutPort?.prepareFrame({
        t,
        dt: Math.min(0.05, dt || 0.016),
        pos: curPos,
        look: curLook,
        fov: sample.fov,
        sunElev: sample.sunElev,
      });

      renderer.setRenderTarget(target);
      renderer.setScissorTest(false);
      renderer.setViewport(0, 0, rtW, rtH);
      renderer.clear();
      renderer.render(scene, camera);
      return target.texture;
    } catch {
      return null;
    } finally {
      camera.position.copy(savedPos);
      camera.quaternion.copy(savedQuat);
      camera.fov = savedFov;
      camera.aspect = savedAspect;
      camera.updateProjectionMatrix();

      renderer.setRenderTarget(prevTarget);
      renderer.setViewport(savedViewport);
      renderer.setScissor(savedScissor);
      renderer.setScissorTest(savedScissorTest);

      try {
        liveCutPort?.restoreFrame();
      } catch {
        // Never allow port cleanup failure to prevent camera/renderer restoration.
      }
    }
  }

  function dispose(): void {
    rt?.dispose();
    rt = null;
    rtW = 0;
    rtH = 0;
  }

  return { warm, renderCut, dispose };
}
