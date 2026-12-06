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
import type { Vec3 } from './config';
import { CAMERA_CLEARANCE, solveChaseCamera } from './cameraObstacles';
import { cameraRoom, cameraObstacles, overheadCameraBoxes } from './warehouseCameraObstacles';
import { architectureVisibility } from './warehouseArt';
import { raisedWallIds, overviewArtBounds, cargoObscuresForks, VEHICLE_GHOST_OPACITY, LOAD_GHOST_OPACITY } from './gameplayPolish';
import { GhostMaterialController } from './ghostMaterials';
import { cargoContactBounds } from './advancedLighting';
import { warehouseLayout } from './layout';
import { forkMounts } from '../vehicle/assets/mounts';
import {
  boundsCorners, cameraPosition, fitOrthographicZoom,
  isRotating, normalizeTurn,
} from './cameraMath';
import type { TurnDirection } from './cameraMath';
import type { CameraTurnSignal } from './cameraTurnSignal';
import type { SceneResetSignal } from './resetSignal';

const { bounds, cameraRig } = sceneConfig;
const artBounds = overviewArtBounds(bounds);
const corners = boundsCorners(artBounds);

function setData(canvas: HTMLCanvasElement, name: string, value: string) {
  if (canvas.dataset[name] !== value) canvas.dataset[name] = value;
}

export function CameraController({ reset, turns, mode, vehicle, carriage, cargoRoots, walls, overhead }: {
  reset: SceneResetSignal; turns: CameraTurnSignal; mode: CameraMode;
  vehicle: RefObject<Group | null>;
  carriage: RefObject<Group | null>;
  cargoRoots: RefObject<Map<string, Group>>;
  walls: RefObject<Group | null>;
  overhead: RefObject<Group | null>;
}) {
  const observedReset = useRef(reset.generation);
  const get = useThree((state) => state.get);
  const [overview] = useState(() => get().camera);
  const [perspective] = useState(() => new PerspectiveCamera(55, 1, 0.04, 100));
  const previousMode = useRef<CameraMode>('isometric');
  const previousVehicle = useRef<Group | null>(null);
  const point = useRef(new Vector3());
  const reducedMotion = useRef(false);
  const ghost = useRef(new GhostMaterialController());
  useEffect(() => () => ghost.current.restore(), []);

  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => { reducedMotion.current = query.matches; };
    sync();
    query.addEventListener('change', sync);
    return () => query.removeEventListener('change', sync);
  }, []);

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

    function syncArchitecture(eye: Vector3, clearance = CAMERA_CLEARANCE) {
      const visibility = architectureVisibility(activeMode, eye.y, clearance);
      const raised = raisedWallIds(activeMode, eye.x - cameraRig.target[0], eye.z - cameraRig.target[2]);
      if (walls.current) {
        walls.current.visible = true;
        for (const wall of walls.current.children) wall.visible = raised.includes(wall.userData.warehouseWall);
      }
      if (overhead.current) overhead.current.visible = visibility.overhead;
      setData(canvas, 'artArchitecture', activeMode === 'isometric' ? 'cutaway' : 'interior');
      setData(canvas, 'artRaisedWalls', walls.current?.children.filter((wall) => wall.visible)
        .map((wall) => String(wall.userData.warehouseWall)).sort().join('|') ?? '');
      setData(canvas, 'artOverhead', overhead.current?.visible ? 'visible' : 'hidden');
    }

    // Only the vehicle bodywork is ghosted in chase; leave the moving
    // fork carriage solid as a precise reference for cargo alignment.
    // In the driver view, ghost only cargo close to the working forks.
    const ghostRoots: Group[] = [];
    let ghostCargo = 0;
    if (activeMode === 'third-person' && vehicleRoot) ghostRoots.push(vehicleRoot);
    if (activeMode === 'first-person' && vehicleRoot) {
      const p = vehicleRoot.position;
      const yaw = yawFromQuaternion(vehicleRoot.quaternion);
      const lift = carriage.current ? carriage.current.position.y - p.y : 0;
      for (const cargo of warehouseLayout.cargo) {
        const root = cargoRoots.current.get(cargo.id);
        if (!root) continue;
        const cp = root.position;
        const box = cargoContactBounds(cargo, [cp.x, cp.y, cp.z], root.quaternion);
        if (cargoObscuresForks(box, [p.x, p.y, p.z], yaw, lift)) {
          ghostRoots.push(root);
          ghostCargo++;
        }
      }
    }
    const ghostCount = ghost.current.update(ghostRoots, activeMode === 'third-person' ? VEHICLE_GHOST_OPACITY : LOAD_GHOST_OPACITY);
    setData(canvas, 'cameraGhostMeshes', String(ghostCount));
    setData(canvas, 'cameraGhostCargo', String(ghostCargo));
    setData(canvas, 'cameraGhostOpacity', ghostCount ? String(activeMode === 'third-person' ? VEHICLE_GHOST_OPACITY : LOAD_GHOST_OPACITY) : '1');

    if (activeMode !== 'isometric' && vehicleRoot) {
      const position = vehicleRoot.position;
      const lift = carriage.current ? carriage.current.position.y - position.y : 0;
      const rig = perspectiveRig([position.x, position.y, position.z], yawFromQuaternion(vehicleRoot.quaternion), activeMode, lift);
      if (root.camera !== perspective) root.set({ camera: perspective });
      const aspect = width / height;
      const fov = perspectiveFov(activeMode, aspect);
      if (perspective.aspect !== aspect || perspective.fov !== fov) {
        perspective.aspect = aspect;
        perspective.fov = fov;
        perspective.updateProjectionMatrix();
      }
      let moving = false;
      if (activeMode === 'third-person') {
        const snap = switched || resetChanged || reducedMotion.current;
        const previous: Vec3 | null = snap ? null : [
          perspective.position.x, perspective.position.y, perspective.position.z,
        ];
        // Reserve room for the near-plane corners at the actual aspect.
        // On very wide screens this may exceed the base safety margin.
        const nearHalfHeight = perspective.near * Math.tan(perspective.fov * Math.PI / 360);
        const margin = Math.max(CAMERA_CLEARANCE, Math.hypot(nearHalfHeight * aspect, nearHalfHeight, perspective.near) + 0.03);
        const obstacles = cameraObstacles(cargoRoots.current);
        const alpha = chaseAlpha(delta, snap);
        const openRoof = solveChaseCamera(rig.anchor, rig.eye, previous, alpha, cameraRoom, obstacles, margin);
        // If a raised cargo stack pushes the eye toward the ceiling,
        // cut the overhead group away instead of trapping the camera
        // inside a decorative roof. Otherwise register its real bounds.
        const roofVisible = architectureVisibility(activeMode, openRoof.eye[1], margin).overhead;
        const solved = roofVisible
          ? solveChaseCamera(rig.anchor, rig.eye, previous, alpha, cameraRoom, [...obstacles, ...overheadCameraBoxes], margin)
          : openRoof;
        perspective.position.set(...solved.eye);
        syncArchitecture(perspective.position, margin);
        moving = solved.recovering;
        setData(canvas, 'cameraBoomFraction', solved.desiredFraction.toFixed(5));
        setData(canvas, 'cameraObstruction', solved.obstruction ?? 'none');
        setData(canvas, 'cameraClear', String(solved.clear));
        setData(canvas, 'cameraAnchorRaised', String(solved.anchorRaised));
        delete canvas.dataset.driverForkTipsFramed;
      } else {
        // Driver eye stays rigidly attached to the vehicle. Do not apply
        // chase smoothing or obstruction retraction inside the cab.
        perspective.position.set(...rig.eye);
        syncArchitecture(perspective.position);
        delete canvas.dataset.cameraBoomFraction;
        delete canvas.dataset.cameraObstruction;
        delete canvas.dataset.cameraClear;
        delete canvas.dataset.cameraAnchorRaised;
      }
      perspective.lookAt(...rig.target);
      perspective.updateMatrixWorld();
      if (activeMode === 'first-person' && carriage.current) {
        const forkRoot = carriage.current;
        forkRoot.updateWorldMatrix(true, false);
        const framed = forkMounts.every((mount) => {
          const p = point.current.set(mount.position[0] + mount.size[0] / 2,
            mount.position[1] + mount.size[1] / 2, mount.position[2])
            .applyMatrix4(forkRoot.matrixWorld).project(perspective);
          return Math.abs(p.x) < 0.99 && Math.abs(p.y) < 0.99 && Math.abs(p.z) <= 1;
        });
        // A projection check, not a claim that cargo cannot occlude a tip.
        setData(canvas, 'driverForkTipsFramed', String(framed));
      }
      setData(canvas, 'cameraProjection', 'perspective');
      setData(canvas, 'cameraMoving', String(moving));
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
    delete canvas.dataset.cameraBoomFraction;
    delete canvas.dataset.cameraObstruction;
    delete canvas.dataset.cameraClear;
    delete canvas.dataset.cameraAnchorRaised;
    delete canvas.dataset.driverForkTipsFramed;
    const position = cameraPosition(state.current, cameraRig);
    camera.position.set(...position);
    camera.lookAt(...cameraRig.target);
    syncArchitecture(camera.position);

    const zoom = fitOrthographicZoom(width, height, artBounds, cameraRig);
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
