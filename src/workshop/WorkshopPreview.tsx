import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Mesh, OrthographicCamera, Vector3 } from 'three';
import type { Group } from 'three';
import { ForkliftModel, ForkCarriageModel } from '../vehicle/ForkliftModel';
import type { ForkliftBuildV1 } from '../vehicle/assets/catalog';
import { mountedBuildSignature } from '../vehicle/assets/mountedBuild';
import {
  previewAngle, previewLift, studioZoom, STUDIO_ELEVATION, STUDIO_TARGET_Y,
  STUDIO_RADIUS, STUDIO_MIN_Y, STUDIO_MAX_Y, PREVIEW_LIFT_HEIGHT,
} from './previewMath';

interface PreviewProps {
  view: number;
  raised: boolean;
  build: ForkliftBuildV1;
  onReady: () => void;
}

const stageCorners = [STUDIO_MIN_Y, STUDIO_MAX_Y].flatMap((y) =>
  Array.from({ length: 32 }, (_, i) => {
    const angle = i * Math.PI / 16;
    return new Vector3(Math.sin(angle) * STUDIO_RADIUS, y, Math.cos(angle) * STUDIO_RADIUS);
  }),
);

export function WorkshopPreview({ view, raised, onReady, build }: PreviewProps) {
  const model = useRef<Group>(null);
  const carriage = useRef<Group>(null);
  const wheels = useRef(new Map<string, Group>());
  const reported = useRef(false);
  const reportedBuild = useRef<ForkliftBuildV1 | null>(null);
  const reducedMotion = useRef(false);
  const previousMoving = useRef(false);
  const frames = useRef(0);
  const activeFrameTimes = useRef<number[]>([]);
  const point = useRef(new Vector3());
  const invalidate = useThree((state) => state.invalidate);

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => {
      reducedMotion.current = media.matches;
      invalidate();
    };
    sync();
    media.addEventListener('change', sync);
    return () => media.removeEventListener('change', sync);
  }, [invalidate]);

  useEffect(() => { invalidate(); }, [build, view, raised, invalidate]);

  useFrame(({ camera, size, gl }, delta) => {
    if (!(camera instanceof OrthographicCamera)) return;
    const width = Math.max(1, size.width);
    const height = Math.max(1, size.height);
    const zoom = studioZoom(width, height);
    if (camera.left !== -width / 2 || camera.right !== width / 2 ||
      camera.top !== height / 2 || camera.bottom !== -height / 2 || camera.zoom !== zoom) {
      camera.left = -width / 2; camera.right = width / 2;
      camera.top = height / 2; camera.bottom = -height / 2;
      camera.zoom = zoom;
      camera.updateProjectionMatrix();
    }
    const distance = 6;
    camera.position.set(distance / Math.SQRT2, STUDIO_TARGET_Y + Math.tan(STUDIO_ELEVATION) * distance, distance / Math.SQRT2);
    camera.lookAt(0, STUDIO_TARGET_Y, 0);
    camera.updateMatrixWorld();

    const canvas = gl.domElement;
    let moving = false;
    let buildChanged = false;
    if (model.current && carriage.current) {
      const next = previewAngle(model.current.rotation.y, view, delta, reducedMotion.current);
      model.current.rotation.y = next;
      const lift = previewLift(carriage.current.position.y, raised, delta, reducedMotion.current);
      carriage.current.position.y = lift;
      const liftMoving = lift !== (raised ? PREVIEW_LIFT_HEIGHT : 0);
      moving = next !== view || liftMoving;
      canvas.dataset.previewYaw = next.toFixed(5);
      canvas.dataset.previewMoving = String(next !== view);
      canvas.dataset.previewLiftHeight = lift.toFixed(5);
      canvas.dataset.previewLiftMoving = String(liftMoving);
      canvas.dataset.previewReducedMotion = String(reducedMotion.current);

      if (reportedBuild.current !== build) {
        const signature = mountedBuildSignature(model.current);
        if (signature !== null) {
          // Shadow flags are local to the preview; gameplay meshes keep
          // their existing rendering behavior and physical transforms.
          model.current.traverse((object) => {
            if (object instanceof Mesh) {
              object.castShadow = true;
              object.receiveShadow = true;
            }
          });
          canvas.dataset.visualBuild = signature;
          reportedBuild.current = build;
          buildChanged = true;
        }
      }
    }

    canvas.dataset.previewFramed = String(stageCorners.every((corner) => {
      const p = point.current.copy(corner).project(camera);
      return Math.abs(p.x) <= 0.96 && Math.abs(p.y) <= 0.96 && Math.abs(p.z) <= 1;
    }));
    canvas.dataset.previewViewport = width + 'x' + height;
    canvas.dataset.previewFrames = String(++frames.current);
    // Frame intervals during active animation, not time spent idle. These
    // are browser render-cadence observations, not GPU execution timings.
    if (moving && !previousMoving.current) {
      activeFrameTimes.current = [];
      canvas.dataset.previewFrameSamples = '[]';
    }
    if (previousMoving.current && Number.isFinite(delta) && delta > 0) {
      const samples = activeFrameTimes.current;
      samples.push(delta * 1000);
      if (samples.length > 180) samples.shift();
    }
    if (!moving && previousMoving.current) {
      canvas.dataset.previewFrameSamples = JSON.stringify(activeFrameTimes.current);
    }
    // Previous completed frame, plus one final invalidation for fresh
    // metrics after a build or animation change. No idle render loop.
    canvas.dataset.previewDrawCalls = String(gl.info.render.calls);
    canvas.dataset.previewTriangles = String(gl.info.render.triangles);
    canvas.dataset.previewGeometries = String(gl.info.memory.geometries);
    canvas.dataset.previewTextures = String(gl.info.memory.textures);
    if (!reported.current && size.width > 0 && size.height > 0 && gl.info.render.calls > 0 && reportedBuild.current === build) {
      reported.current = true;
      onReady();
    }
    if (moving || previousMoving.current || buildChanged || !reported.current) invalidate();
    previousMoving.current = moving;
  });

  return (
    <>
      <color attach="background" args={['#203e4b']} />
      <hemisphereLight args={['#fff2dc', '#8494b8', 2.15]} />
      <directionalLight position={[4, 7, 5]} intensity={3.1} castShadow
        shadow-mapSize-width={1024} shadow-mapSize-height={1024}
        shadow-camera-left={-2.6} shadow-camera-right={2.6}
        shadow-camera-top={2.6} shadow-camera-bottom={-2.6}
        shadow-camera-near={0.1} shadow-camera-far={18} shadow-normalBias={0.025} shadow-bias={-0.00015} />
      <directionalLight position={[-4, 3, -4]} color="#94dbe5" intensity={1.65} />
      <mesh position={[0, -0.19, 0]} receiveShadow>
        <cylinderGeometry args={[1.65, 1.77, 0.30, 64]} />
        <meshStandardMaterial color="#456978" roughness={0.7} metalness={0.18} />
      </mesh>
      <mesh position={[0, -0.018, 0]} receiveShadow>
        <cylinderGeometry args={[1.62, 1.62, 0.036, 64]} />
        <meshStandardMaterial color="#e5e9d8" roughness={0.82} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.002, 0]}>
        <ringGeometry args={[1.40, 1.47, 64]} />
        <meshStandardMaterial color="#efba50" roughness={0.65} />
      </mesh>
      <mesh position={[0, -0.35, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[24, 24]} />
        <meshStandardMaterial color="#274755" roughness={0.98} />
      </mesh>
      <gridHelper args={[12, 24, '#52717b', '#365766']} position={[0, -0.348, 0]} />
      <group ref={model}>
        <ForkliftModel wheels={wheels.current} build={build} />
        <group ref={carriage}><ForkCarriageModel build={build} /></group>
      </group>
    </>
  );
}
