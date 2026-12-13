import * as THREE from 'three';

/**
 * Live Real-Time 3D Cinema Fly-Through Cut (Cut 3 · 「叁 · 飞掠紫霄」).
 * Temporarily pilots the shared main Three.js camera & scene along a dramatic
 * low-to-high crane arc over Act 2 Zixiao Imperial Plaza & Main Hall (or Terrace 1
 * red-wall mirror runway if Zixiao GLB is still streaming), renders cleanly into an
 * offscreen WebGLRenderTarget for seamless Ink-Wipe compositing with anime plates,
 * and restores every camera/scene property in a finally block.
 */
export function createCinema3DCutRenderer({
  renderer,
  scene,
  camera,
  mirrorWater,
  zixiaoDiorama,
  envSystem,
  ensureEnvironmentIbl,
  state
}) {
  let rt = null;
  let rtW = 0;
  let rtH = 0;
  const savedPos = new THREE.Vector3();
  const savedQuat = new THREE.Quaternion();
  const savedFogCol = new THREE.Color();
  const curPos = new THREE.Vector3();
  const curLook = new THREE.Vector3();

  // Smooth cubic ease for sweeping crane acceleration
  const easeIO = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

  function ensureTarget() {
    if (!renderer) return null;
    const size = renderer.getDrawingBufferSize(new THREE.Vector2());
    const w = Math.max(320, Math.min(1440, Math.round(size.x * 0.85)));
    const h = Math.max(180, Math.min(810, Math.round(size.y * 0.85)));
    if (rt && rtW === w && rtH === h) return rt;
    rt?.dispose();
    rt = new THREE.WebGLRenderTarget(w, h, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      type: THREE.UnsignedByteType,
      colorSpace: THREE.SRGBColorSpace,
      samples: renderer.capabilities.isWebGL2 ? 4 : 0,
      depthBuffer: true,
      stencilBuffer: false
    });
    rtW = w;
    rtH = h;
    return rt;
  }

  function warm() {
    zixiaoDiorama?.ensurePreloaded?.();
    envSystem?.ensureDistantPeakPhotos?.(2);
    ensureEnvironmentIbl?.();
  }

  function renderCut({ u, t, dt }) {
    if (!renderer || !scene || !camera) return null;
    const target = ensureTarget();
    if (!target) return null;

    // Trigger preload if not already kicked off
    zixiaoDiorama?.ensurePreloaded?.();
    ensureEnvironmentIbl?.();

    const s = easeIO(THREE.MathUtils.clamp(u, 0, 1));
    const useZixiao = Boolean(zixiaoDiorama);

    // Save main scene camera & fog cleanly
    savedPos.copy(camera.position);
    savedQuat.copy(camera.quaternion);
    const savedFov = camera.fov;
    const savedAspect = camera.aspect;
    const savedFogDensity = scene.fog ? scene.fog.density : 0.0046;
    if (scene.fog) savedFogCol.copy(scene.fog.color);
    const savedActiveIdx = mirrorWater?.getActiveTerraceIdx?.(savedPos.z) || 1;
    const prevTarget = renderer.getRenderTarget();

    try {
      camera.aspect = rtW / Math.max(1, rtH);
      if (useZixiao) {
        // Dramatic sweeping crane arc: skim low across Zixiao mirror pool -> surge upward past peacock-blue eaves!
        const arc = Math.sin(s * Math.PI);
        curPos.set(
          THREE.MathUtils.lerp(-4.4, 3.8, s),
          THREE.MathUtils.lerp(4.95, 9.85, s) - arc * 0.45,
          THREE.MathUtils.lerp(-68.2, -79.4, s)
        );
        curLook.set(
          THREE.MathUtils.lerp(0.65, -0.55, s),
          THREE.MathUtils.lerp(7.95, 10.85, s),
          -95.12
        );
        camera.fov = THREE.MathUtils.lerp(56.0, 44.0, s);
      } else {
        // Fallback: Terrace 1 mirror-water runway & red-wall colonnade sweep
        curPos.set(THREE.MathUtils.lerp(-2.2, 2.2, s), THREE.MathUtils.lerp(1.7, 3.4, s), THREE.MathUtils.lerp(-2.0, -32.0, s));
        curLook.set(0.0, THREE.MathUtils.lerp(2.2, 4.4, s), THREE.MathUtils.lerp(-30.0, -64.0, s));
        camera.fov = THREE.MathUtils.lerp(54.0, 44.0, s);
      }
      camera.position.copy(curPos);
      camera.lookAt(curLook);
      camera.updateProjectionMatrix();

      // Update Act 2 terrace visibility, lighting tint, and mirror reflection cleanly
      const activeIdx = useZixiao ? 2 : 1;
      mirrorWater?.setActiveTerrace?.(activeIdx, camera.position.z);
      if (scene.fog) {
        scene.fog.color.setHex(useZixiao ? 0xd2dce2 : 0xcadbe7);
        scene.fog.density = useZixiao ? 0.0038 : 0.0044;
      }
      const proxyState = {
        ...state,
        inspecting: null,
        act2CurtainVis: 1.0,
        hoveredObj: null
      };
      if (useZixiao) {
        zixiaoDiorama.update({
          t,
          dt: Math.min(0.05, dt || 0.016),
          camera,
          curFog: scene.fog ? scene.fog.color : savedFogCol,
          curFogDensity: scene.fog ? scene.fog.density : 0.0038,
          state: proxyState
        });
      }
      const activeMirror = mirrorWater?.getActiveMirrorByIdx?.(activeIdx);
      if (activeMirror?.mat?.uniforms?.uTime) {
        activeMirror.mat.uniforms.uTime.value = t;
      }

      renderer.setRenderTarget(target);
      renderer.clear();
      renderer.render(scene, camera);
      renderer.setRenderTarget(prevTarget);
      return target.texture;
    } catch {
      renderer.setRenderTarget(prevTarget);
      return null;
    } finally {
      camera.position.copy(savedPos);
      camera.quaternion.copy(savedQuat);
      camera.fov = savedFov;
      camera.aspect = savedAspect;
      camera.updateProjectionMatrix();
      if (scene.fog) {
        scene.fog.color.copy(savedFogCol);
        scene.fog.density = savedFogDensity;
      }
      mirrorWater?.setActiveTerrace?.(savedActiveIdx, savedPos.z);
    }
  }

  function dispose() {
    rt?.dispose();
    rt = null;
    rtW = rtH = 0;
  }

  return { warm, renderCut, dispose };
}
