import type { Vec3 } from '../../scene/config';
import type { AssetGeometry, VisualMesh } from './geometry';

type Surface = Extract<VisualMesh, { shape: 'mesh' }>;
type Slab = Extract<VisualMesh, { shape: 'box' }>;
interface BakedPart {
  shells: Omit<Surface, 'shape' | 'position' | 'mirrored'>[];
  slabs: (Omit<Slab, 'shape' | 'position' | 'size'> & { position: number[]; size: number[] })[];
}

const origin: Vec3 = [0, 0, 0];

export function bakedGeometry({ shells, slabs }: BakedPart, paired = false): AssetGeometry {
  const contacts = slabs.map(({ position: [x, y, z], size: [l, h, w], ...material }): Slab =>
    ({ ...material, shape: 'box', position: [x, y, z], size: [l, h, w] }));
  const right: readonly VisualMesh[] = [
    ...contacts,
    ...shells.map((shell): Surface => ({ ...shell, shape: 'mesh', position: origin, mirrored: false })),
  ];
  if (!paired) return () => right;

  const left: readonly VisualMesh[] = [
    ...contacts.map((slab): Slab => {
      const [x, y, z] = slab.position;
      return { ...slab, position: [x, y, -z] };
    }),
    ...shells.map((shell): Surface => ({ ...shell, shape: 'mesh', position: origin, mirrored: true })),
  ];
  return (side) => side === -1 ? left : right;
}
