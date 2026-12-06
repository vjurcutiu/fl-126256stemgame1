import { describe, expect, it } from 'vitest';
import {
  PREVIEW_STEP, PREVIEW_LIFT_HEIGHT, previewAngle, previewLift, studioZoom,
  STUDIO_RADIUS, STUDIO_MIN_Y, STUDIO_MAX_Y, STUDIO_TARGET_Y, STUDIO_ELEVATION, STUDIO_MARGIN,
} from '../../src/workshop/previewMath';
import { matchingPreset, workshopPresets } from '../../src/workshop/presets';
import { DEFAULT_BUILD, buildSignature, sanitizeBuild, selectAsset } from '../../src/vehicle/assets/catalog';
import { forkliftParts, forkliftWheels, forkliftConfig } from '../../src/vehicle/config';
import { wheelEnvelope } from '../../src/vehicle/assets/mounts';

describe('C05-T01 preview framing and bounded animation', () => {
  it.each([[30, 0], [60, 4], [144, -5]])('converges at %i Hz for %i starting quarter-turns', (fps, turns) => {
    let angle = turns * PREVIEW_STEP;
    const target = angle + PREVIEW_STEP;
    for (let frame = 0; frame < 600 && angle !== target; frame++) {
      const next = previewAngle(angle, target, 1 / fps);
      expect(next).toBeGreaterThanOrEqual(angle);
      expect(next).toBeLessThanOrEqual(target);
      angle = next;
    }
    expect(angle).toBe(target);
  });

  it('takes the shortest route, caps long frame gaps and settles exactly', () => {
    const current = 2 * Math.PI - 0.2;
    const next = previewAngle(current, 0, 1 / 60);
    expect(next).toBeGreaterThan(current);
    expect(next).toBeLessThan(2 * Math.PI);
    expect(previewAngle(0, Math.PI, 100)).toBeLessThanOrEqual(Math.PI * 0.3 + 1e-10);
    expect(previewAngle(0, PREVIEW_STEP, 0)).toBe(0);
    expect(previewAngle(0, PREVIEW_STEP, NaN)).toBe(0);
    let angle = current;
    for (let i = 0; i < 600 && angle !== 0; i++) angle = previewAngle(angle, 0, 1 / 60);
    expect(angle).toBe(0);
  });

  it('raises and lowers only the visual carriage, respecting reduced motion', () => {
    let height = 0;
    for (let i = 0; i < 600 && height !== PREVIEW_LIFT_HEIGHT; i++) {
      const next = previewLift(height, true, 1 / 60);
      expect(next).toBeGreaterThanOrEqual(height);
      expect(next).toBeLessThanOrEqual(PREVIEW_LIFT_HEIGHT);
      height = next;
    }
    expect(height).toBe(PREVIEW_LIFT_HEIGHT);
    for (let i = 0; i < 600 && height !== 0; i++) height = previewLift(height, false, 1 / 60);
    expect(height).toBe(0);
    expect(PREVIEW_LIFT_HEIGHT).toBeLessThan(forkliftConfig.liftMax);
    expect(previewLift(0, true, 0, true)).toBe(PREVIEW_LIFT_HEIGHT);
    expect(previewLift(PREVIEW_LIFT_HEIGHT, false, 0, true)).toBe(0);
    expect(previewAngle(0, PREVIEW_STEP, 0, true)).toBe(PREVIEW_STEP);
    expect(previewLift(0.3, true, NaN)).toBe(0.3);
  });

  it('contains the physical mount envelopes including raised forks and wheel hub allowance', () => {
    for (const part of forkliftParts) {
      for (const x of [-1, 1]) for (const z of [-1, 1]) {
        expect(Math.hypot(part.position[0] + x * part.size[0] / 2,
          part.position[2] + z * part.size[2] / 2)).toBeLessThanOrEqual(STUDIO_RADIUS);
      }
      expect(part.position[1] - part.size[1] / 2).toBeGreaterThanOrEqual(STUDIO_MIN_Y);
      expect(part.position[1] + part.size[1] / 2 + (part.movesWithLift ? PREVIEW_LIFT_HEIGHT : 0)).toBeLessThanOrEqual(STUDIO_MAX_Y);
    }
    for (const wheel of forkliftWheels) {
      const extentX = Math.abs(wheel.position[0]) + wheelEnvelope.radius;
      const extentZ = Math.abs(wheel.position[2]) + wheelEnvelope.width / 2 + wheelEnvelope.hubExtension;
      expect(Math.hypot(extentX, extentZ)).toBeLessThanOrEqual(STUDIO_RADIUS);
      expect(wheel.position[1] + wheelEnvelope.radius).toBeLessThanOrEqual(STUDIO_MAX_Y);
    }
  });

  it.each([[310, 280], [410, 350], [700, 500], [1000, 640], [320, 600], [1, 1]])(
    'fits the full studio volume at %i × %i CSS pixels', (width, height) => {
      const zoom = studioZoom(width, height);
      expect(zoom).toBeGreaterThan(0);
      // Analytic projection for all angles around the bounding cylinder.
      for (let i = 0; i < 128; i++) {
        const a = i * Math.PI / 64;
        for (const y of [STUDIO_MIN_Y, STUDIO_MAX_Y]) {
          const x = STUDIO_RADIUS * Math.cos(a);
          const z = STUDIO_RADIUS * Math.sin(a);
          const horizontal = (x - z) / Math.SQRT2;
          const depth = (x + z) / Math.SQRT2;
          const vertical = (y - STUDIO_TARGET_Y) * Math.cos(STUDIO_ELEVATION) -
            depth * Math.sin(STUDIO_ELEVATION);
          expect(Math.abs(horizontal * zoom * 2 / width)).toBeLessThanOrEqual(STUDIO_MARGIN + 1e-10);
          expect(Math.abs(vertical * zoom * 2 / height)).toBeLessThanOrEqual(STUDIO_MARGIN + 1e-10);
        }
      }
    },
  );
});

describe('C05-T02 curated presets remain ordinary validated builds', () => {
  it('recognizes exactly three distinct complete catalog builds and custom selections', () => {
    expect(workshopPresets.map((preset) => preset.id)).toEqual(['classic', 'monster', 'robot']);
    expect(new Set(workshopPresets.map((preset) => buildSignature(preset.build))).size).toBe(3);
    for (const preset of workshopPresets) {
      expect(sanitizeBuild(preset.build)).toEqual(preset.build);
      expect(matchingPreset(preset.build)?.id).toBe(preset.id);
    }
    expect(matchingPreset(DEFAULT_BUILD)?.id).toBe('classic');
    const changed = selectAsset(workshopPresets[2].build, 'wheels', 'wheels-classic');
    expect(matchingPreset(changed)).toBeUndefined();
  });
});
