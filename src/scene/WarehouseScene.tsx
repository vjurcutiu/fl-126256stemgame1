import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { restingCenterY, sceneConfig } from './config';
import type { Vec3 } from './config';

interface BoxProps {
  position: Vec3;
  size: Vec3;
  color: string;
}

function Box({ position, size, color }: BoxProps) {
  return (
    <mesh position={position}>
      <boxGeometry args={size} />
      <meshStandardMaterial color={color} roughness={0.85} />
    </mesh>
  );
}

// Report readiness only after the renderer has completed a draw with geometry.
// This is an automated smoke-test signal, not a player-facing debug interface.
function FrameReady({ onReady }: { onReady: () => void }) {
  const reported = useRef(false);

  useFrame(({ gl }) => {
    if (!reported.current && gl.info.render.calls > 0) {
      reported.current = true;
      onReady();
    }
  });

  return null;
}

function ForkliftPlaceholder() {
  // Static primitive geometry only. Motion, lifting and detailed art belong to
  // their own implementation batches.
  return (
    <group position={[-1.4, 0, 0.8]}>
      <Box position={[0, 0.48, 0]} size={[1.45, 0.65, 0.9]} color="#e7ae31" />
      <Box position={[-0.22, 1.06, 0]} size={[0.75, 0.55, 0.74]} color="#3f5263" />
      <Box position={[0.68, 0.95, 0]} size={[0.12, 1.65, 0.76]} color="#354553" />
      <Box position={[1.12, 0.13, -0.25]} size={[0.88, 0.10, 0.14]} color="#788793" />
      <Box position={[1.12, 0.13, 0.25]} size={[0.88, 0.10, 0.14]} color="#788793" />
      {[-0.50, 0.45].flatMap((x) =>
        [-0.48, 0.48].map((z) => (
          <mesh key={x + ':' + z} position={[x, 0.25, z]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.25, 0.25, 0.20, 16]} />
            <meshStandardMaterial color="#26333d" roughness={0.95} />
          </mesh>
        )),
      )}
    </group>
  );
}

export function WarehouseScene({ onReady }: { onReady: () => void }) {
  const { floor, background } = sceneConfig;
  return (
    <>
      <color attach="background" args={[background]} />
      <hemisphereLight args={['#fff5df', '#657485', 2]} />
      <directionalLight position={[5, 9, 6]} intensity={2.2} />
      <Box
        position={[0, floor.top - floor.thickness / 2, 0]}
        size={[floor.width, floor.thickness, floor.depth]}
        color="#9aafb9"
      />
      <gridHelper args={[10, 10, '#748c98', '#899da7']} position={[0, floor.top + 0.005, 0]} />
      <Box position={[0, 0.7, -4.85]} size={[12, 1.4, 0.3]} color="#b4c6cf" />
      <Box position={[-5.85, 0.7, 0]} size={[0.3, 1.4, 10]} color="#b4c6cf" />
      <Box position={[2.8, restingCenterY(1), -1.6]} size={[1, 1, 1]} color="#c78145" />
      <Box position={[3.9, restingCenterY(0.7), -1.6]} size={[0.85, 0.7, 0.85]} color="#549a92" />
      <Box position={[2.8, restingCenterY(0.65), 1.2]} size={[1.2, 0.65, 0.8]} color="#637fb3" />
      <ForkliftPlaceholder />
      <FrameReady onReady={onReady} />
    </>
  );
}
