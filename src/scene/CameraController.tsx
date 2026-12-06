import { useEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { OrthographicCamera, PerspectiveCamera, Vector3 } from 'three';
import type { Group } from 'three';
import { yawFromQuaternion } from '../vehicle/drive';
import { chaseAlpha, perspectiveFov, perspectiveRig } from './cameraViews';
import type { CameraMode } from './cameraViews';
import { applyDriverCutaway } from './driverCutaway';
import { sceneConfig } from './config';
import {
  boundsCorners, cameraPosition, fitOrthographicZoom,
  isRotating, normalizeTurn,
} from './cameraMath';
import type { TurnDirection } from './cameraMath';
import type { CameraTurnSignal } from './cameraTurnSignal';
import type { SceneResetSignal } from './resetSignal';

const { bounds, cameraRig } = sceneConfig;
const corners = boundsCorners(bounds);

function setData(canvas: HTMLCanvasElement, name: string, value: string) {
  if (canvas.dataset[name] !== value) canvas.dataset[name] = value;
}

export function CameraController({ reset, turns, mode, vehicle }: {
  reset: SceneResetSignal; turns: CameraTurnSignal; mode: CameraMode;
  vehicle: RefObject<Group | null>;
}) {
  const observedReset = useRef(reset.generation);
  const get = useThree((state) => state.get);
  const [overview] = useState(() => get().camera);
  const [perspective] = useState(() => new PerspectiveCamera(55, 1, 0.04, 100));
  const previousMode = useRef<CameraMode>('isometric');
  const previousVehicle = useRef<Group | null>(null);
  const point = useRef(new Vector3());
  const eye = useRef(new Vector3());

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const direction: TurnDirection | null =
        event.code === 'KeyQ' ? -1 : event.code === 'KeyE' ? 1 : null;
      if (mode !== 'isometric' || direction === null || event.repeat || event.ctrlKey || event.altKey || event.metaKey) return;
      if (event.target instanceof HTMLElement &&
        (event.target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(event.target.tagName))) return;

      event.preventDefault();
      turns.request(direction);
    }

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [turns, mode]);

  useFrame((root, delta) => {
    const { size, gl } = root;
    if (!(overview instanceof OrthographicCamera)) return;
    const resetChanged = observedReset.current !== reset.generation;
    if (resetChanged) {
      turns.reset();
      observedReset.current = reset.generation;
    }
    const state = turns.advance(delta);
    const width = Math.max(1, size.width);
    const height = Math.max(1, size.height);
    const canvas = gl.domElement;
    const vehicleRoot = vehicle.current;
    // Do not replace Canvas, scene, assets or physics world to switch views.
    const activeMode = vehicleRoot ? mode : 'isometric';
    const switched = previousMode.current !== activeMode || previousVehicle.current !== vehicleRoot;
    const hidden = vehicleRoot ? applyDriverCutaway(vehicleRoot, activeMode === 'first-person') : 0;
    setData(canvas, 'cameraMode', activeMode);
    setData(canvas, 'cameraViewport', width + 'x' + height);
    setData(canvas, 'cameraResetEpoch', String(observedReset.current));
    setData(canvas, 'cameraHiddenParts', String(hidden));
    previousMode.current = activeMode;
    previousVehicle.current = vehicleRoot;

    if (activeMode !== 'isometric' && vehicleRoot) {
      const position = vehicleRoot.position;
      const rig = perspectiveRig([position.x, position.y, position.z], yawFromQuaternion(vehicleRoot.quaternion), activeMode);
      if (root.camera !== perspective) root.set({ camera: perspective });
      const aspect = width / height;
      const fov = perspectiveFov(activeMode, aspect);
      if (perspective.aspect !== aspect || perspective.fov !== fov) {
        perspective.aspect = aspect;
        perspective.fov = fov;
        perspective.updateProjectionMatrix();
      }
      eye.current.set(...rig.eye);
      const alpha = activeMode === 'first-person' ? 1 : chaseAlpha(delta, switched || resetChanged);
      perspective.position.lerp(eye.current, alpha);
      perspective.lookAt(...rig.target);
      perspective.updateMatrixWorld();
      setData(canvas, 'cameraProjection', 'perspective');
      setData(canvas, 'cameraMoving', String(perspective.position.distanceToSquared(eye.current) > 0.0001));
      setData(canvas, 'cameraX', perspective.position.x.toFixed(5));
      setData(canvas, 'cameraY', perspective.position.y.toFixed(5));
      setData(canvas, 'cameraZ', perspective.position.z.toFixed(5));
      setData(canvas, 'cameraTargetX', rig.target[0].toFixed(5));
      setData(canvas, 'cameraTargetY', rig.target[1].toFixed(5));
      setData(canvas, 'cameraTargetZ', rig.target[2].toFixed(5));
      // Full-scene framing and quadrant numbers apply only to overview.
      delete canvas.dataset.cameraAngle;
      delete canvas.dataset.cameraFramed;
      return;
    }

    if (root.camera !== overview) root.set({ camera: overview });
    const camera = overview;
    setData(canvas, 'cameraProjection', 'orthographic');
    const position = cameraPosition(state.current, cameraRig);
    camera.position.set(...position);
    camera.lookAt(...cameraRig.target);

    const zoom = fitOrthographicZoom(width, height, bounds, cameraRig);
    if (camera.left !== -width / 2 || camera.right !== width / 2 ||
      camera.top !== height / 2 || camera.bottom !== -height / 2 || camera.zoom !== zoom) {
      camera.left = -width / 2;
      camera.right = width / 2;
      camera.top = height / 2;
      camera.bottom = -height / 2;
      camera.zoom = zoom;
      camera.updateProjectionMatrix();
    }
    camera.updateMatrixWorld();

    // Lightweight DOM signals for browser tests; no debug panel or gameplay UI.
    const moving = isRotating(state);
    setData(canvas, 'cameraMoving', String(moving));
    setData(canvas, 'cameraX', camera.position.x.toFixed(5));
    setData(canvas, 'cameraY', camera.position.y.toFixed(5));
    setData(canvas, 'cameraZ', camera.position.z.toFixed(5));
    setData(canvas, 'cameraTargetX', String(cameraRig.target[0]));
    setData(canvas, 'cameraTargetY', String(cameraRig.target[1]));
    setData(canvas, 'cameraTargetZ', String(cameraRig.target[2]));
    if (!moving) {
      const relativeX = camera.position.x - cameraRig.target[0];
      const relativeZ = camera.position.z - cameraRig.target[2];
      const turn = Math.round((Math.atan2(relativeX, relativeZ) - Math.PI / 4) / (Math.PI / 2));
      setData(canvas, 'cameraAngle', String(normalizeTurn(turn)));
    }
    const framed = corners.every((corner) => {
      const p = point.current.set(...corner).project(camera);
      return Math.abs(p.x) <= 0.96 && Math.abs(p.y) <= 0.96 && Math.abs(p.z) <= 1;
    });
    setData(canvas, 'cameraFramed', String(framed));
  });

  return null;
}
