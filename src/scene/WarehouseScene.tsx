import type { SceneResetSignal } from './resetSignal';
import type { CameraTurnSignal } from './cameraTurnSignal';
import type { TouchInput } from '../touch/TouchInput';
import { CameraController } from './CameraController';
import { sceneConfig } from './config';
import type { Vec3 } from './config';
import { warehouseLayout } from './layout';
import { CargoPhysics } from '../physics/CargoPhysics';
import type { ForkliftBuildV1 } from '../vehicle/assets/catalog';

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

export function WarehouseScene({ onReady, build, reset, camera, touch }: {
  onReady: () => void; build: ForkliftBuildV1; reset: SceneResetSignal;
  camera: CameraTurnSignal; touch: TouchInput;
}) {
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
      <CargoPhysics onReady={onReady} reset={reset} build={build} touch={touch} />
      <CameraController reset={reset} turns={camera} />
    </>
  );
}
