import { describe, expect, it } from 'vitest';
import { GRAPHICS_STORAGE_KEY, GRAPHICS_QUALITIES, sanitizeGraphicsPreference,
  resolveGraphicsQuality, graphicsBudget, graphicsDpr, budgetForProfile,
  loadGraphicsPreference, saveGraphicsPreference } from '../../src/scene/graphicsQuality';
import type { GraphicsStorage } from '../../src/scene/graphicsQuality';
import { warehouseLightingConfig } from '../../src/scene/warehouseLighting';
import { advancedLightingConfig, headlampSpecs } from '../../src/scene/advancedLighting';
import { FRAME_SAMPLE_CAPACITY, FrameIntervalWindow, summarizeFrameIntervals } from '../../src/scene/graphicsTelemetry';

describe('G07-T01 rendering budgets and preference persistence', () => {
  it('resolves auto to the existing device profiles; manual selections override the device', () => {
    expect(resolveGraphicsQuality('auto', false)).toBe('high');
    expect(resolveGraphicsQuality('auto', true)).toBe('medium');
    for (const quality of GRAPHICS_QUALITIES) {
      expect(resolveGraphicsQuality(quality, false)).toBe(quality);
      expect(resolveGraphicsQuality(quality, true)).toBe(quality);
    }
    for (const value of [undefined, null, '', 'HIGH', 'ultra', 'desktop', {}, [], 1]) {
      expect(sanitizeGraphicsPreference(value)).toBe('auto');
    }
  });

  it('applies each budget to real lighting configuration and pixel ratio', () => {
    for (const quality of GRAPHICS_QUALITIES) {
      const budget = graphicsBudget(quality);
      const lighting = warehouseLightingConfig(budget.lightingProfile);
      const advanced = advancedLightingConfig(budget.lightingProfile);
      expect(budgetForProfile(budget.lightingProfile)).toBe(budget);
      expect(lighting.mapSize).toBe(budget.shadowMapSize);
      expect(lighting.fixtures).toHaveLength(budget.fixtureLights);
      expect(headlampSpecs(budget.lightingProfile)).toHaveLength(budget.headlights);
      expect(advanced.reflectionIntensity).toBe(budget.reflectionIntensity);
      expect(advanced.headlightIntensity).toBe(budget.headlightIntensity);
      expect(advanced.contactOpacity).toBe(budget.contactOpacity);
      expect(graphicsDpr(quality)).toEqual([Math.min(1, budget.dprCap), budget.dprCap]);
    }
    expect(graphicsBudget('low')).toMatchObject({
      shadowMapSize: 0, fixtureLights: 0, headlights: 0, reflectionIntensity: 0, dprCap: 0.85,
    });
    expect(graphicsBudget('medium')).toMatchObject({ shadowMapSize: 1024, fixtureLights: 2, headlights: 2, dprCap: 1.25 });
    expect(graphicsBudget('high')).toMatchObject({ shadowMapSize: 2048, fixtureLights: 4, headlights: 2, dprCap: 1.5 });
    expect(advancedLightingConfig('low').contactOpacity).toBeGreaterThan(0);
  });

  it('persists only graphics preferences and handles blocked or invalid storage', () => {
    const data = new Map<string, string>([['stem-warehouse:forklift-build:v1', 'unrelated build']]);
    const storage: GraphicsStorage = {
      getItem: (key) => data.get(key) ?? null,
      setItem: (key, value) => { data.set(key, value); },
    };
    expect(loadGraphicsPreference(() => storage)).toBe('auto');
    for (const value of ['low', 'medium', 'high', 'auto'] as const) {
      expect(saveGraphicsPreference(value, () => storage)).toBe(true);
      expect(data.get(GRAPHICS_STORAGE_KEY)).toBe(value);
      expect(loadGraphicsPreference(() => storage)).toBe(value);
    }
    expect(data.get('stem-warehouse:forklift-build:v1')).toBe('unrelated build');
    data.set(GRAPHICS_STORAGE_KEY, 'corrupt');
    expect(loadGraphicsPreference(() => storage)).toBe('auto');
    const blocked = () => { throw new Error('Storage disabled'); };
    expect(loadGraphicsPreference(blocked)).toBe('auto');
    expect(saveGraphicsPreference('high', blocked)).toBe(false);
  });
});

describe('G07-T02 bounded foreground render-cadence measurements', () => {
  it('calculates median and nearest-rank p95 without mutating input', () => {
    const values = [20, 10, 40, 30, NaN, -2, Infinity, 0];
    expect(summarizeFrameIntervals(values)).toEqual({ count: 4, medianMs: 25, p95Ms: 40 });
    expect(values[0]).toBe(20);
    expect(summarizeFrameIntervals([])).toEqual({ count: 0, medianMs: 0, p95Ms: 0 });
    expect(summarizeFrameIntervals(Array.from({ length: 100 }, (_, i) => i + 1)).p95Ms).toBe(95);
  });

  it('drops inactive first deltas, caps the window, and resets across quality changes', () => {
    const window = new FrameIntervalWindow();
    window.push(30);
    expect(window.summary().count).toBe(0);
    for (let i = 0; i < FRAME_SAMPLE_CAPACITY; i++) window.push(0.016);
    expect(window.summary()).toEqual({ count: FRAME_SAMPLE_CAPACITY, medianMs: 16, p95Ms: 16 });
    for (let i = 0; i < FRAME_SAMPLE_CAPACITY; i++) window.push(0.033);
    window.push(NaN);
    window.push(-1);
    expect(window.summary()).toEqual({ count: FRAME_SAMPLE_CAPACITY, medianMs: 33, p95Ms: 33 });
    window.reset();
    window.push(90);
    window.push(0.025);
    expect(window.summary()).toEqual({ count: 1, medianMs: 25, p95Ms: 25 });
  });
});
