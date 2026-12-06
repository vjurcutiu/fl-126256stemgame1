import { BoxGeometry, BufferGeometry, CylinderGeometry, Float32BufferAttribute, LatheGeometry, SphereGeometry, Vector2 } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { Vec3 } from '../../scene/config';
import type { VisualMesh } from './geometry';

export function createMeshGeometry(part: VisualMesh, miniature = false) {
  switch (part.shape) {
    case 'box': return new BoxGeometry(...part.size);
    case 'rounded-box': return new RoundedBoxGeometry(...part.size, 1, part.radius);
    case 'cylinder':
      return new CylinderGeometry(part.radius, part.radius, part.height, miniature ? Math.min(12, part.segments) : part.segments);
    case 'lathe':
      return new LatheGeometry(part.profile.map(([radius, axial]) => new Vector2(radius, axial)),
        miniature ? Math.min(12, part.segments) : part.segments);
    case 'ellipsoid':
      return new SphereGeometry(0.5, miniature ? 10 : 24, miniature ? 6 : 16);
    case 'mesh': {
      const geometry = new BufferGeometry();
      geometry.setAttribute('position', new Float32BufferAttribute(part.positions, 3));
      geometry.setAttribute('normal', new Float32BufferAttribute(part.normals, 3));
      geometry.setIndex(part.indices);
      return geometry;
    }
  }
}

const unitScale: Vec3 = [1, 1, 1];
const mirroredScale: Vec3 = [1, 1, -1];
export function meshScale(part: VisualMesh): Vec3 {
  if (part.shape === 'ellipsoid') return part.size;
  return part.shape === 'mesh' && part.mirrored ? mirroredScale : unitScale;
}
