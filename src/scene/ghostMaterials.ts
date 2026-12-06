import { Mesh } from 'three';
import type { Material, Object3D } from 'three';

interface OriginalMaterial {
  opacity: number;
  transparent: boolean;
  depthWrite: boolean;
}

/** Per-mesh materials in this renderer are owned by the mounted scene.
 * Restore their original flags/opacity, including any authored material
 * transparency. No new materials, geometry, or physics objects. */
export class GhostMaterialController {
  private readonly originals = new Map<Material, OriginalMaterial>();
  private roots: readonly Object3D[] = [];
  private opacity = 1;
  private count = 0;

  update(roots: readonly Object3D[], opacity: number): number {
    // Builds and cargo meshes are fixed for the mounted play session.
    // Avoid re-traversing every vehicle mesh on every rendered frame.
    if (opacity === this.opacity && roots.length === this.roots.length &&
      roots.every((root, index) => root === this.roots[index])) return this.count;
    this.roots = [...roots];
    this.opacity = opacity;
    const wanted = new Set<Material>();
    let meshes = 0;
    for (const root of roots) root.traverse((object) => {
      if (!(object instanceof Mesh)) return;
      meshes++;
      for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
        wanted.add(material);
      }
    });
    for (const [material, state] of this.originals) {
      if (wanted.has(material)) continue;
      material.opacity = state.opacity;
      material.transparent = state.transparent;
      material.depthWrite = state.depthWrite;
      material.needsUpdate = true;
      this.originals.delete(material);
    }
    for (const material of wanted) {
      let state = this.originals.get(material);
      if (!state) {
        state = { opacity: material.opacity, transparent: material.transparent, depthWrite: material.depthWrite };
        this.originals.set(material, state);
        material.transparent = true;
        material.depthWrite = false;
        material.needsUpdate = true;
      }
      material.opacity = state.opacity * opacity;
    }
    this.count = meshes;
    return meshes;
  }

  restore(): void { this.update([], 1); }
}
