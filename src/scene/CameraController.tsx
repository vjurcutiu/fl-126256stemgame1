import { useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { OrthographicCamera, Vector3 } from 'three';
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

export function CameraController({ reset, turns }: { reset: SceneResetSignal; turns: CameraTurnSignal }) {
  const observedReset = useRef(reset.generation);
  const point = useRef(new Vector3());

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const direction: TurnDirection | null =
        event.code === 'KeyQ' ? -1 : event.code === 'KeyE' ? 1 : null;
      if (direction === null || event.repeat || event.ctrlKey || event.altKey || event.metaKey) return;
      if (event.target instanceof HTMLElement &&
        (event.target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(event.target.tagName))) return;

      event.preventDefault();
      turns.request(direction);
    }

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [turns]);

  useFrame(({ camera, size, gl }, delta) => {
    if (!(camera instanceof OrthographicCamera)) return;

    if (observedReset.current !== reset.generation) {
      turns.reset();
      observedReset.current = reset.generation;
    }
    const state = turns.advance(delta);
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
    setData(canvas, 'cameraViewport', width + 'x' + height);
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
