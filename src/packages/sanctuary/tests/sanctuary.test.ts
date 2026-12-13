import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { computeSummitDawnState } from '../../topography';
import {
  buildActs3And4,
  buildCloudIpApparitions,
  buildMountainEnvironment,
  buildTerrace12Architecture,
  buildWindowsAndBeams,
  buildZixiaoRoyalPlaza,
  createSanctuaryMaterials,
} from '../index';

function createStubTexLoader() {
  const loaded: Array<{ url: string; srgb: boolean; tex: THREE.DataTexture }> = [];
  const loadTex = (url: string, srgb = true, rx = 1, ry = 1): THREE.Texture => {
    const tex = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1);
    tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.repeat.set(rx, ry);
    loaded.push({ url, srgb, tex });
    return tex;
  };
  return { loadTex, loaded };
}

describe('sanctuary deep module', () => {
  it('loads all 7 pre-baked WebP PBR maps with exact sRGB/linear color spaces (no CPU canvas bake)', () => {
    const scene = new THREE.Scene();
    const { loadTex, loaded } = createStubTexLoader();
    const fogAct1 = new THREE.Color(0x2e4552);

    const mats = createSanctuaryMaterials({
      scene,
      loadTex,
      fogAct1,
      maxAniso: 4,
      isMobile: false,
    });

    expect(mats.glazedTileMat).toBeInstanceOf(THREE.MeshPhysicalMaterial);
    expect(mats.emeraldTileMat).toBeInstanceOf(THREE.MeshPhysicalMaterial);
    expect(mats.skyDomeMat).toBeInstanceOf(THREE.ShaderMaterial);

    const byUrl = new Map(loaded.map((entry) => [entry.url, entry]));
    expect(byUrl.get('/pbr/baked/bluestone_diff.webp')?.srgb).toBe(true);
    expect(byUrl.get('/pbr/baked/bluestone_nor.webp')?.srgb).toBe(false);
    expect(byUrl.get('/pbr/baked/bluestone_rough.webp')?.srgb).toBe(false);
    expect(byUrl.get('/pbr/baked/glazed_peacock_diff.webp')?.srgb).toBe(true);
    expect(byUrl.get('/pbr/baked/glazed_emerald_diff.webp')?.srgb).toBe(true);
    expect(byUrl.get('/pbr/baked/glazed_tile_nor.webp')?.srgb).toBe(false);
    expect(byUrl.get('/pbr/baked/glazed_tile_rough.webp')?.srgb).toBe(false);

    // Peacock and emerald glazed tiles share the exact same pre-baked normal & roughness textures.
    expect(mats.glazedTileMat.normalMap).toBe(mats.emeraldTileMat.normalMap);
    expect(mats.glazedTileMat.roughnessMap).toBe(mats.emeraldTileMat.roughnessMap);
  });

  it('builds Acts 1-4 architecture, environment, windows, Zixiao, and Cloud-IP headlessly', () => {
    const scene = new THREE.Scene();
    const { loadTex } = createStubTexLoader();
    const fogAct1 = new THREE.Color(0x2e4552);
    const loadMgr = new THREE.LoadingManager();
    const interactables: THREE.Object3D[] = [];
    const camera = new THREE.PerspectiveCamera(45, 16 / 9, 0.1, 1000);
    camera.position.set(0, 1.5, -10);
    camera.updateMatrixWorld();

    const materials = createSanctuaryMaterials({
      scene,
      loadTex,
      fogAct1,
      maxAniso: 4,
      isMobile: false,
    });

    const arch = buildTerrace12Architecture({ scene, fogAct1, materials });
    expect(arch.floatingSteps.length).toBeGreaterThan(0);
    expect(arch.archPortalMat).toBeInstanceOf(THREE.ShaderMaterial);

    const env = buildMountainEnvironment({
      scene,
      fogAct1,
      cloudPuffTexs: materials.cloudPuffTexs,
      maxAniso: 4,
      isMobile: false,
      curDpr: 1,
      loadTex,
    });
    const curtainVis = env.updateLightCurtains({
      t: 1,
      dt: 0.016,
      gateActive: false,
      camera,
      raycaster: new THREE.Raycaster(),
      mouseNdc: new THREE.Vector2(0, 0),
      mouseSmooth: new THREE.Vector2(0, 0),
      archPortalMat: arch.archPortalMat,
      archPortalMesh: arch.archPortalMesh,
    });
    expect(curtainVis.act2CurtainVis).toBeGreaterThanOrEqual(0);
    expect(curtainVis.act4CurtainVis).toBeGreaterThanOrEqual(0);

    const winBeams = buildWindowsAndBeams({
      scene,
      loadTex,
      loadMgr,
      fogAct1,
      materials,
      deferBeams: true,
    });
    expect(winBeams.windowEntries.length).toBe(7);

    const zixiao = buildZixiaoRoyalPlaza({ scene, fogAct1, materials, interactables });
    expect(zixiao.hotspotEntries.length).toBe(3);

    const acts34 = buildActs3And4({
      scene,
      materials,
      helpers: {
        makeMingCurvedEaveGeo: materials.makeMingCurvedEaveGeo,
        addCurvedArchRoof: materials.addCurvedArchRoof,
      },
      interactables,
      onPlayFoley: vi.fn(),
    });
    expect(acts34.group).toBeInstanceOf(THREE.Group);

    const cloudIp = buildCloudIpApparitions({
      scene,
      fogAct1,
      archPortalMat: arch.archPortalMat,
      archPortalMesh: arch.archPortalMesh,
      interactables,
      isMobile: false,
      onUnlockWonder: vi.fn(),
      onPlayFoley: vi.fn(),
    });

    camera.position.set(0, 19, -206);
    camera.updateMatrixWorld();

    // Verify zero-floor Xuanwu condensation curve monotonicity across summit scroll.
    cloudIp.update({
      t: 1,
      dt: 0.016,
      gateActive: false,
      camera,
      currentP: 0.8,
      summitMix: 0.3,
      dawn: computeSummitDawnState(0.8),
      curFog: fogAct1,
      mouseNdc: new THREE.Vector2(0, 0),
      raycaster: new THREE.Raycaster(),
      inspectKind: null,
    });
    const visAt80 = cloudIp.getXuanwuVisibility();

    for (let step = 0; step < 40; step++) {
      cloudIp.update({
        t: 2 + step * 0.05,
        dt: 0.05,
        gateActive: false,
        camera,
        currentP: 0.88,
        summitMix: 0.9,
        dawn: computeSummitDawnState(0.88),
        curFog: fogAct1,
        mouseNdc: new THREE.Vector2(0, 0),
        raycaster: new THREE.Raycaster(),
        inspectKind: null,
      });
    }
    const visAt88 = cloudIp.getXuanwuVisibility();

    expect(visAt80).toBe(0);
    expect(visAt88).toBeGreaterThan(0);
  });
});
