import { useLayoutEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { ACESFilmicToneMapping, DataTexture, DataUtils, EquirectangularReflectionMapping,
  HalfFloatType, LinearFilter, LinearSRGBColorSpace, PMREMGenerator, RGBAFormat } from 'three';
import type { WebGLRenderTarget } from 'three';
import { advancedLightingConfig, ADVANCED_LIGHTING_VERSION, environmentPixels,
  ENVIRONMENT_WIDTH, ENVIRONMENT_HEIGHT } from './advancedLighting';
import type { LightingProfile } from './warehouseLighting';

type ReflectionStatus = 'pending' | 'ready' | 'fallback' | 'error' | 'disabled';

export function WarehouseReflections({ profile }: { profile: LightingProfile }) {
  const gl = useThree((state) => state.gl);
  const scene = useThree((state) => state.scene);
  const status = useRef<ReflectionStatus>('pending');
  const owned = useRef<WebGLRenderTarget | null>(null);
  const config = advancedLightingConfig(profile);
  const enabled = config.reflectionIntensity > 0;

  // Medium and High share the same PMREM resource. Low releases it
  // entirely; camera changes never recreate it. No background replacement.
  useLayoutEffect(() => {
    const prior = scene.environment;
    if (!enabled) {
      scene.environment = null;
      status.current = 'disabled';
      owned.current = null;
      return () => {
        if (scene.environment === null) scene.environment = prior;
        status.current = 'pending';
      };
    }
    let generator: PMREMGenerator | null = null;
    let source: DataTexture | null = null;
    let target: WebGLRenderTarget | null = null;
    status.current = 'pending';
    try {
      if (!gl.extensions.has('EXT_color_buffer_float') && !gl.extensions.has('EXT_color_buffer_half_float')) {
        status.current = 'fallback';
      } else {
        const pixels = environmentPixels();
        const data = new Uint16Array(pixels.length);
        for (let i = 0; i < pixels.length; i++) data[i] = DataUtils.toHalfFloat(pixels[i]);
        source = new DataTexture(data, ENVIRONMENT_WIDTH, ENVIRONMENT_HEIGHT, RGBAFormat, HalfFloatType);
        source.mapping = EquirectangularReflectionMapping;
        source.colorSpace = LinearSRGBColorSpace;
        source.minFilter = source.magFilter = LinearFilter;
        source.generateMipmaps = false;
        source.needsUpdate = true;
        generator = new PMREMGenerator(gl);
        target = generator.fromEquirectangular(source);
        scene.environment = target.texture;
        owned.current = target;
        status.current = 'ready';
      }
    } catch (error) {
      // Retain direct lighting on unsupported/failed reflection hardware.
      target?.dispose();
      target = null;
      owned.current = null;
      scene.environment = prior;
      status.current = 'error';
      console.warn('Warehouse reflection prefilter unavailable', error);
    } finally {
      generator?.dispose();
      source?.dispose();
    }
    return () => {
      if (target && scene.environment === target.texture) scene.environment = prior;
      target?.dispose();
      owned.current = null;
      status.current = 'pending';
    };
  }, [gl, scene, enabled]);

  useLayoutEffect(() => {
    const toneMapping = gl.toneMapping;
    const exposure = gl.toneMappingExposure;
    const intensity = scene.environmentIntensity;
    gl.toneMapping = ACESFilmicToneMapping;
    gl.toneMappingExposure = config.exposure;
    scene.environmentIntensity = config.reflectionIntensity;
    return () => {
      gl.toneMapping = toneMapping;
      gl.toneMappingExposure = exposure;
      scene.environmentIntensity = intensity;
    };
  }, [gl, scene, config.exposure, config.reflectionIntensity]);

  useFrame(() => {
    const canvas = gl.domElement;
    const target = owned.current;
    const ready = Boolean(target && scene.environment === target.texture);
    const signal = (name: string, value: string | number | boolean) => {
      const text = String(value);
      if (canvas.dataset[name] !== text) canvas.dataset[name] = text;
    };
    signal('advancedLightingVersion', ADVANCED_LIGHTING_VERSION);
    signal('lightingToneMapping', gl.toneMapping === ACESFilmicToneMapping ? 'aces' : 'other');
    signal('lightingExposure', gl.toneMappingExposure);
    signal('lightingReflectionStatus', status.current);
    signal('lightingReflectionReady', ready);
    signal('lightingReflectionId', ready && target ? target.texture.uuid : 'none');
    signal('lightingReflectionIntensity', scene.environmentIntensity);
    signal('lightingReflectionSize', ready && target ? target.width + 'x' + target.height : 'none');
  }, -0.4);

  return null;
}
