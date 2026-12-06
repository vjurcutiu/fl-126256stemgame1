import type { Group } from 'three';
import { forkliftConfig, chassisParts, liftParts, forkliftWheels } from './config';

export function ForkliftModel({ wheels }: { wheels: Map<string, Group> }) {
  const { wheelRadius, wheelWidth } = forkliftConfig;
  return (
    <>
      {chassisParts.map((part) => (
        <mesh key={part.id} position={part.position}>
          <boxGeometry args={part.size} />
          <meshStandardMaterial color={part.color} roughness={0.85} />
        </mesh>
      ))}
      {forkliftWheels.map((wheel) => (
        <group key={wheel.id} position={wheel.position}>
          <group ref={(group) => {
            if (group) wheels.set(wheel.id, group);
            else wheels.delete(wheel.id);
          }}>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[wheelRadius, wheelRadius, wheelWidth, 20]} />
              <meshStandardMaterial color="#26333d" roughness={0.95} />
            </mesh>
            <mesh position={[0, 0, wheel.side * (wheelWidth / 2 + 0.012)]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.14, 0.14, 0.025, 16]} />
              <meshStandardMaterial color="#8d9aa2" roughness={0.7} />
            </mesh>
            {/* A visible wheel marking makes rotation apparent in the blockout. */}
            <mesh position={[0.075, 0, wheel.side * (wheelWidth / 2 + 0.03)]}>
              <boxGeometry args={[0.09, 0.035, 0.015]} />
              <meshStandardMaterial color="#435361" />
            </mesh>
          </group>
        </group>
      ))}
    </>
  );
}

/** A separate rendered group follows the actual dynamic lift carriage. */
export function ForkCarriageModel() {
  return (
    <>
      {liftParts.map((part) => (
        <mesh key={part.id} position={part.position}>
          <boxGeometry args={part.size} />
          <meshStandardMaterial color={part.color} roughness={0.85} />
        </mesh>
      ))}
    </>
  );
}
