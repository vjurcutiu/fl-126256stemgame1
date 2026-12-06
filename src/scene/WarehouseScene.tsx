import { CameraController } from './CameraController';
import { sceneConfig } from './config';
import type { Vec3 } from './config';
import { warehouseLayout } from './layout';
import { CargoPhysics } from '../physics/CargoPhysics';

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

function ForkliftPlaceholder() {
  // Static primitive geometry only. Vehicle colliders, motion, lifting and detailed art belong to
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
      {warehouseLayout.staticBoxes.map((box) => (
        <Box key={box.id} position={box.position} size={box.size} color={box.color} />
      ))}
      <gridHelper args={[10, 10, '#748c98', '#899da7']} position={[0, floor.top + 0.005, 0]} />
      <ForkliftPlaceholder />
      <CargoPhysics onReady={onReady} />
      <CameraController />
    </>
  );
}
