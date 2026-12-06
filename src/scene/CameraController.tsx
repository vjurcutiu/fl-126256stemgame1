import { useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { OrthographicCamera, Vector3 } from 'three';
import { sceneConfig } from './config';
import {
  advanceRotation, boundsCorners, cameraPosition, fitOrthographicZoom,
  isRotating, normalizeTurn, requestTurn,
} from './cameraMath';
import type { RotationState, TurnDirection } from './cameraMath';
import type { SceneResetSignal } from './resetSignal';

const { bounds, cameraRig } = sceneConfig;
const corners = boundsCorners(bounds);

function setData(canvas: HTMLCanvasElement, name: string, value: string) {
  if (canvas.dataset[name] !== value) canvas.dataset[name] = value;
}

export function CameraController({ reset }: { reset: SceneResetSignal }) {
  const observedReset = useRef(reset.generation);
  const rotation = useRef<RotationState>({ current: 0, target: 0 });
  const point = useRef(new Vector3());

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const direction: TurnDirection | null =
        event.code === 'KeyQ' ? -1 : event.code === 'KeyE' ? 1 : null;
      if (direction === null || event.repeat || event.ctrlKey || event.altKey || event.metaKey) return;
      if (event.target instanceof HTMLElement &&
        (event.target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(event.target.tagName))) return;

      event.preventDefault();
      rotation.current = requestTurn(rotation.current, direction);
    }

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useFrame(({ camera, size, gl }, delta) => {
    if (!(camera instanceof OrthographicCamera)) return;

    if (observedReset.current !== reset.generation) {
      rotation.current = { current: 0, target: 0 };
      observedReset.current = reset.generation;
    }
    const state = advanceRotation(rotation.current, delta);
    rotation.current = state;
    const position = cameraPosition(state.current, cameraRig);
    camera.position.set(...position);
    camera.lookAt(...cameraRig.target);

    const width = Math.max(1, size.width);
    const height = Math.max(1, size.height);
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
    const canvas = gl.domElement;
    setData(canvas, 'cameraResetEpoch', String(observedReset.current));
    setData(canvas, 'cameraMoving', String(moving));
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
