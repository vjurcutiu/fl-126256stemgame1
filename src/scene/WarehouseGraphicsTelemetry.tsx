import { useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Vector2 } from 'three';
import { graphicsBudget } from './graphicsQuality';
import type { GraphicsQuality, GraphicsPreference } from './graphicsQuality';
import { FrameIntervalWindow } from './graphicsTelemetry';

export function WarehouseGraphicsTelemetry({ quality, preference }: {
  quality: GraphicsQuality;
  preference: GraphicsPreference;
}) {
  const intervals = useRef(new FrameIntervalWindow());
  const untilReport = useRef(0);
  const buffer = useRef(new Vector2());
  const profile = useRef<GraphicsQuality | null>(null);
  const hidden = useRef(false);

  useEffect(() => {
    const visibility = () => {
      hidden.current = document.hidden;
      intervals.current.reset();
      untilReport.current = 0;
    };
    visibility();
    document.addEventListener('visibilitychange', visibility);
    return () => document.removeEventListener('visibilitychange', visibility);
  }, []);

  useFrame(({ gl, size }, delta) => {
    const canvas = gl.domElement;
    const signal = (name: string, value: string | number) => {
      const serialized = String(value);
      if (canvas.dataset[name] !== serialized) canvas.dataset[name] = serialized;
    };
    if (profile.current !== quality) {
      intervals.current.reset();
      untilReport.current = 0;
      profile.current = quality;
    }
    if (hidden.current) return;
    intervals.current.push(delta);
    untilReport.current -= Number.isFinite(delta) ? Math.max(0, delta) : 0;
    if (untilReport.current > 0) return;
    untilReport.current = 0.5;
    const stats = intervals.current.summary();
    const budget = graphicsBudget(quality);
    gl.getDrawingBufferSize(buffer.current);
    signal('graphicsVersion', 'g07');
    signal('graphicsPreference', preference);
    signal('graphicsQuality', quality);
    signal('graphicsDprCap', budget.dprCap);
    signal('graphicsDpr', gl.getPixelRatio().toFixed(3));
    signal('graphicsRenderWidth', buffer.current.x);
    signal('graphicsRenderHeight', buffer.current.y);
    signal('graphicsCssWidth', size.width);
    signal('graphicsCssHeight', size.height);
    signal('graphicsFrameSamples', stats.count);
    signal('graphicsMedianMs', stats.medianMs.toFixed(3));
    signal('graphicsP95Ms', stats.p95Ms.toFixed(3));
    signal('graphicsDrawCalls', gl.info.render.calls);
    signal('graphicsTriangles', gl.info.render.triangles);
    signal('graphicsTextures', gl.info.memory.textures);
    signal('graphicsGeometries', gl.info.memory.geometries);
  });
  return null;
}
