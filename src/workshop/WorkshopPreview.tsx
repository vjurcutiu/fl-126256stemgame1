import { useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Group } from 'three';
import { ForkliftModel, ForkCarriageModel } from '../vehicle/ForkliftModel';
import type { ForkliftBuildV1 } from '../vehicle/assets/catalog';
import { mountedBuildSignature } from '../vehicle/assets/mountedBuild';

interface PreviewProps {
  view: number;
  build: ForkliftBuildV1;
  onReady: () => void;
}

export const PREVIEW_STEP = Math.PI / 4;

export function WorkshopPreview({ view, onReady, build }: PreviewProps) {
  const model = useRef<Group>(null);
  const wheels = useRef(new Map<string, Group>());
  const reported = useRef(false);
  const reportedBuild = useRef<ForkliftBuildV1 | null>(null);
  const reducedMotion = useRef(false);

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => { reducedMotion.current = media.matches; };
    sync();
    media.addEventListener('change', sync);
    return () => media.removeEventListener('change', sync);
  }, []);

  useFrame(({ camera, size, gl }, delta) => {
    // Perspective preview with consistent target and generous framing.
    // The preview has no physics runtime or global driving listeners.
    camera.lookAt(0, 0.7, 0);
    if (model.current) {
      const remaining = view - model.current.rotation.y;
      const dt = Math.min(Math.max(delta, 0), 0.1);
      const next = reducedMotion.current || Math.abs(remaining) < 0.002
        ? view
        : model.current.rotation.y + remaining * (1 - Math.exp(-12 * dt));
      model.current.rotation.y = next;
      gl.domElement.dataset.previewYaw = next.toFixed(5);
      gl.domElement.dataset.previewMoving = String(next !== view);
      if (reportedBuild.current !== build) {
        const signature = mountedBuildSignature(model.current);
        if (signature !== null) {
          gl.domElement.dataset.visualBuild = signature;
          reportedBuild.current = build;
        }
      }
    }
    // Readiness means at least one render has actually submitted geometry.
    if (!reported.current && size.width > 0 && size.height > 0 && gl.info.render.calls > 0) {
      reported.current = true;
      onReady();
    }
  });

  return (
    <>
      <color attach="background" args={['#dceae9']} />
      <hemisphereLight args={['#fff6db', '#69858d', 2.4]} />
      <directionalLight position={[4, 7, 5]} intensity={3} />
      <directionalLight position={[-4, 3, -4]} color="#a9d8f6" intensity={1.4} />
      <mesh position={[0, -0.15, 0]}>
        <cylinderGeometry args={[1.65, 1.77, 0.3, 64]} />
        <meshStandardMaterial color="#526f78" roughness={0.75} />
      </mesh>
      <mesh position={[0, 0.005, 0]}>
        <cylinderGeometry args={[1.60, 1.60, 0.01, 64]} />
        <meshStandardMaterial color="#f4f4e8" roughness={0.88} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.013, 0]}>
        <ringGeometry args={[1.40, 1.46, 64]} />
        <meshStandardMaterial color="#f1bc49" />
      </mesh>
      <gridHelper args={[12, 24, '#8eafb0', '#b9d1d1']} position={[0, -0.31, 0]} />
      <group ref={model}>
        <ForkliftModel wheels={wheels.current} build={build} />
        <ForkCarriageModel build={build} />
      </group>
    </>
  );
}
