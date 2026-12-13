import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export interface AddMergedByMaterialOptions {
  readonly noShadowMats?: ReadonlySet<THREE.Material> | null;
  readonly castShadow?: boolean;
  readonly receiveShadow?: boolean;
}

/**
 * Merge static architectural sub-meshes grouped by material, applying each
 * source mesh's local matrix before merging (~95% fewer draw calls).
 */
export function addMergedByMaterial(
  parent: THREE.Object3D,
  meshes: readonly THREE.Mesh[],
  {
    noShadowMats = null,
    castShadow = false,
    receiveShadow = false,
  }: AddMergedByMaterialOptions = {},
): void {
  const buckets = new Map<THREE.Material, THREE.BufferGeometry[]>();
  const seenSrcGeos = new Set<THREE.BufferGeometry>();

  for (const m of meshes) {
    m.updateMatrix();
    seenSrcGeos.add(m.geometry);
    const baked = m.geometry.clone();
    baked.applyMatrix4(m.matrix);
    const mat = Array.isArray(m.material) ? m.material[0] : m.material;
    if (!mat) {
      baked.dispose();
      continue;
    }
    let list = buckets.get(mat);
    if (!list) {
      list = [];
      buckets.set(mat, list);
    }
    list.push(baked);
  }

  for (const [mat, geos] of buckets.entries()) {
    const merged = geos.length === 1 ? geos[0] : mergeGeometries(geos, false);
    if (merged) {
      const out = new THREE.Mesh(merged, mat);
      out.castShadow = castShadow && !(noShadowMats?.has(mat) ?? false);
      out.receiveShadow = receiveShadow;
      parent.add(out);
    }
    if (geos.length > 1) {
      for (const g of geos) g.dispose();
    }
  }

  for (const g of seenSrcGeos) {
    g.dispose();
  }
}
