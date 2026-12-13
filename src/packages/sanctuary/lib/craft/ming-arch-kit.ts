import * as THREE from 'three';
import { createWudangGltfLoader } from './gltf-loader';

export const MING_ARCH_KIT_URL = '/models/ming_arch_kit.glb';
export const XUANYUE_PAIFANG_URL = '/models/xuanyue_paifang.glb';
export const ACT1_VALLEY_CLIFFS_URL = '/models/act1_valley_cliffs.glb';

export interface MingArchKitGeometries {
  readonly dougong: THREE.BufferGeometry;
  readonly chiwen: THREE.BufferGeometry;
  readonly lotusFinial: THREE.BufferGeometry;
  readonly palaceLanternFrame: THREE.BufferGeometry;
  readonly palaceLanternCore: THREE.BufferGeometry;
  readonly cloudBridgeStep: THREE.BufferGeometry;
}

type KitReadyCallback = (kit: MingArchKitGeometries) => void;

let cachedKit: MingArchKitGeometries | null = null;
let loadStarted = false;
const pendingListeners: KitReadyCallback[] = [];

function canLoadBrowserGlb(): boolean {
  if (typeof window === 'undefined' || typeof fetch !== 'function') return false;
  const proto = window.location?.protocol ?? '';
  return proto === 'http:' || proto === 'https:';
}

function extractGeometryByName(root: THREE.Object3D, name: string): THREE.BufferGeometry | null {
  let found: THREE.BufferGeometry | null = null;
  root.traverse((obj) => {
    if (found) return;
    if (
      obj instanceof THREE.Mesh &&
      obj.name === name &&
      obj.geometry instanceof THREE.BufferGeometry
    ) {
      found = obj.geometry;
    }
  });
  return found;
}

/**
 * Subscribe to the shared Ming Architectural Reuse Kit (`/models/ming_arch_kit.glb`).
 * Fetches the single 128 KB Meshopt GLB once per session and invokes every registered
 * callback with the 6 sculpted reusable BufferGeometries so InstancedMeshes and
 * procedural placeholders across Acts 1-4 upgrade seamlessly with zero extra draw calls.
 */
export function onMingArchKitReady(callback: KitReadyCallback): void {
  if (cachedKit) {
    callback(cachedKit);
    return;
  }
  pendingListeners.push(callback);
  if (loadStarted || !canLoadBrowserGlb()) return;
  loadStarted = true;

  const loader = createWudangGltfLoader();
  loader.load(
    MING_ARCH_KIT_URL,
    (gltf) => {
      const root = gltf?.scene;
      if (!root) return;
      const dougong = extractGeometryByName(root, 'dougong');
      const chiwen = extractGeometryByName(root, 'chiwen');
      const lotusFinial = extractGeometryByName(root, 'lotus_finial');
      const palaceLanternFrame = extractGeometryByName(root, 'palace_lantern_frame');
      const palaceLanternCore = extractGeometryByName(root, 'palace_lantern_core');
      const cloudBridgeStep = extractGeometryByName(root, 'cloud_bridge_step');
      if (
        !dougong ||
        !chiwen ||
        !lotusFinial ||
        !palaceLanternFrame ||
        !palaceLanternCore ||
        !cloudBridgeStep
      ) {
        return;
      }

      cachedKit = {
        dougong,
        chiwen,
        lotusFinial,
        palaceLanternFrame,
        palaceLanternCore,
        cloudBridgeStep,
      };
      const queued = pendingListeners.splice(0, pendingListeners.length);
      for (const cb of queued) {
        cb(cachedKit);
      }
    },
    undefined,
    () => {
      // Keep procedural fallback geometry active cleanly if offline/unavailable
    },
  );
}

/**
 * Safely swap a Mesh or InstancedMesh's placeholder geometry to a shared sculpted GLB
 * BufferGeometry, disposing the replaced placeholder without touching shared kit buffers.
 */
export function swapGeometrySafe(
  target: THREE.Mesh | THREE.InstancedMesh,
  nextGeo: THREE.BufferGeometry,
): void {
  const prev = target.geometry;
  if (prev === nextGeo) return;
  target.geometry = nextGeo;
  if (prev instanceof THREE.BufferGeometry) {
    prev.dispose();
  }
}

/**
 * Load a standalone sculpted GLB in browser environments while staying a silent no-op
 * under headless Node/Vitest runs.
 */
export function loadSanctuaryGlb(url: string, onLoaded: (scene: THREE.Group) => void): void {
  if (!canLoadBrowserGlb()) return;
  const loader = createWudangGltfLoader();
  loader.load(
    url,
    (gltf) => {
      if (gltf?.scene) onLoaded(gltf.scene);
    },
    undefined,
    () => {
      // Silent graceful degradation to procedural scene if asset fails to fetch
    },
  );
}
