import { memo, useMemo } from 'react';
import { BoxGeometry, CylinderGeometry, Matrix4, Euler, Vector3, SphereGeometry, Quaternion } from 'three';
import type { VisualMesh } from '../vehicle/assets/geometry';
import type { AssetEntry } from '../vehicle/assets/catalog';
import { forkMounts } from '../vehicle/assets/mounts';

type Face = { points: [number, number][]; depth: number; color: string; shade: number };

// Static orthographic miniatures from the exact mesh descriptors used in
// the shared forklift renderer. No additional canvases or image downloads.
function facesFor(part: VisualMesh, offset: Vector3, rearView = false): Face[] {
  const geo = part.shape === 'box' ? new BoxGeometry(...part.size) :
    part.shape === 'ellipsoid' ? new SphereGeometry(0.5, 10, 6) :
      new CylinderGeometry(part.radius, part.radius, part.height, Math.min(12, part.segments));
  try {
    const matrix = new Matrix4().compose(
      new Vector3(...part.position).add(offset),
      new Quaternion().setFromEuler(new Euler(...(part.rotation ?? [0, 0, 0]))),
      part.shape === 'ellipsoid' ? new Vector3(...part.size) : new Vector3(1, 1, 1),
    );
    const position = geo.getAttribute('position');
    const index = geo.getIndex();
    const length = index?.count ?? position.count;
    const camera = new Vector3(rearView ? -1 : 1, 0.76, 1.15).normalize();
    const right = new Vector3(0, 1, 0).cross(camera).normalize();
    const up = camera.clone().cross(right).normalize();
    const light = new Vector3(0.5, 1, 0.8).normalize();
    const faces: Face[] = [];
    for (let i = 0; i < length; i += 3) {
      const vertices = [0, 1, 2].map((n) => new Vector3().fromBufferAttribute(position, index ? index.getX(i + n) : i + n).applyMatrix4(matrix));
      const normal = vertices[1].clone().sub(vertices[0]).cross(vertices[2].clone().sub(vertices[0])).normalize();
      if (normal.dot(camera) <= 0.0001) continue;
      faces.push({
        points: vertices.map((v): [number, number] => [v.dot(right), -v.dot(up)]),
        depth: vertices.reduce((sum, v) => sum + v.dot(camera), 0) / 3,
        color: part.color,
        shade: Math.max(0, normal.dot(light)) * 0.30 + 0.70,
      });
    }
    return faces;
  } finally { geo.dispose(); }
}

function miniature(asset: Extract<AssetEntry, { status: 'ready' }>): Face[] {
  const faces = asset.slot === 'forks'
    ? forkMounts.flatMap((mount) => asset.geometry(mount.position[2] < 0 ? -1 : 1)
      .flatMap((mesh) => facesFor(mesh, new Vector3(0, 0, mount.position[2]))))
    : asset.geometry(1).flatMap((mesh) => facesFor(mesh, new Vector3(), asset.slot === 'rear'));
  if (!faces.length) return [];
  const points = faces.flatMap((face) => face.points);
  const minX = Math.min(...points.map((p) => p[0])), maxX = Math.max(...points.map((p) => p[0]));
  const minY = Math.min(...points.map((p) => p[1])), maxY = Math.max(...points.map((p) => p[1]));
  const scale = Math.min(50 / Math.max(0.001, maxX - minX), 36 / Math.max(0.001, maxY - minY));
  return faces.sort((a, b) => a.depth - b.depth).map((face) => ({
    ...face, points: face.points.map(([x, y]) => [
      (x - (minX + maxX) / 2) * scale + 32, (y - (minY + maxY) / 2) * scale + 24,
    ]),
  }));
}

export const AssetThumbnail = memo(function AssetThumbnail({ asset }: { asset: AssetEntry }) {
  const faces = useMemo(() => asset.status === 'ready' ? miniature(asset) : [], [asset]);
  return (
    <svg viewBox="0 0 64 48" aria-hidden="true" focusable="false" data-asset-thumbnail={asset.id}>
      {faces.map((face, i) => {
        const rgb = parseInt(face.color.slice(1), 16);
        const channels = [16, 8, 0].map((shift) => Math.round(((rgb >> shift) & 255) * face.shade));
        const color = 'rgb(' + channels.join(',') + ')';
        return <polygon key={i} points={face.points.map(([x, y]) => x.toFixed(2) + ',' + y.toFixed(2)).join(' ')}
          fill={color} stroke={color} strokeWidth="0.13" strokeLinejoin="round"/>;
      })}
    </svg>
  );
});
