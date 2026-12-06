import { memo, useMemo } from 'react';
import { Matrix4, Euler, Vector3, Quaternion } from 'three';
import type { VisualMesh } from '../vehicle/assets/geometry';
import { createMeshGeometry, meshScale } from '../vehicle/assets/meshGeometry';
import type { AssetEntry } from '../vehicle/assets/catalog';
import { forkMounts } from '../vehicle/assets/mounts';

type Face = { points: [number, number][]; depth: number; color: string; shade: number };

// Static orthographic miniatures from the exact mesh descriptors used in
// the shared forklift renderer. No additional canvases or image downloads.
function facesFor(part: VisualMesh, offset: Vector3, rearView = false): Face[] {
  const geo = createMeshGeometry(part, true);
  try {
    const matrix = new Matrix4().compose(
      new Vector3(...part.position).add(offset),
      new Quaternion().setFromEuler(new Euler(...(part.rotation ?? [0, 0, 0]))),
      new Vector3(...meshScale(part)),
    );
    const position = geo.getAttribute('position');
    const index = geo.getIndex();
    const length = index?.count ?? position.count;
    const mirrored = matrix.determinant() < 0;
    const points = Array.from({ length: position.count },
      (_, i) => new Vector3().fromBufferAttribute(position, i).applyMatrix4(matrix));
    const camera = new Vector3(rearView ? -1 : 1, 0.76, 1.15).normalize();
    const right = new Vector3(0, 1, 0).cross(camera).normalize();
    const up = camera.clone().cross(right).normalize();
    const light = new Vector3(0.5, 1, 0.8).normalize();
    const faces: Face[] = [];
    const edge = new Vector3();
    const normal = new Vector3();
    for (let i = 0; i < length; i += 3) {
      const vertices = (mirrored ? [0, 2, 1] : [0, 1, 2]).map((n) => points[index ? index.getX(i + n) : i + n]);
      normal.subVectors(vertices[1], vertices[0]).cross(edge.subVectors(vertices[2], vertices[0])).normalize();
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

const thumbnailImages = new WeakMap<AssetEntry, string>();

function thumbnailImage(asset: Extract<AssetEntry, { status: 'ready' }>): string {
  const cached = thumbnailImages.get(asset);
  if (cached) return cached;

  const polygons = miniature(asset).map((face) => {
    const rgb = parseInt(face.color.slice(1), 16);
    const channels = [16, 8, 0].map((shift) => Math.round(((rgb >> shift) & 255) * face.shade));
    const color = 'rgb(' + channels.join(',') + ')';
    const points = face.points.map(([x, y]) => x.toFixed(2) + ',' + y.toFixed(2)).join(' ');
    return '<polygon points="' + points + '" fill="' + color + '" stroke="' + color + '"/>';
  }).join('');
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 48" stroke-width=".13" stroke-linejoin="round">'
    + polygons + '</svg>';
  const image = 'data:image/svg+xml,' + encodeURIComponent(svg);
  thumbnailImages.set(asset, image);
  return image;
}

export const AssetThumbnail = memo(function AssetThumbnail({ asset }: { asset: AssetEntry }) {
  const image = useMemo(() => asset.status === 'ready' ? thumbnailImage(asset) : undefined, [asset]);
  return <img width={64} height={48} alt="" decoding="async" data-asset-thumbnail={asset.id} src={image} />;
});
