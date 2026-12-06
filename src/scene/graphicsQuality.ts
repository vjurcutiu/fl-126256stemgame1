// Rendering preferences are deliberately independent of the saved
// forklift build, control layout, camera mode and simulation clock.
export const GRAPHICS_QUALITIES = ['low', 'medium', 'high'] as const;
export type GraphicsQuality = typeof GRAPHICS_QUALITIES[number];
export type GraphicsPreference = 'auto' | GraphicsQuality;
export type LightingProfile = 'low' | 'touch' | 'desktop';

export interface GraphicsBudget {
  quality: GraphicsQuality;
  lightingProfile: LightingProfile;
  dprCap: number;
  shadowMapSize: number;
  fixtureLights: number;
  headlights: number;
  reflectionIntensity: number;
  headlightIntensity: number;
  contactOpacity: number;
}

const budgets: Readonly<Record<GraphicsQuality, GraphicsBudget>> = Object.freeze({
  low: Object.freeze({ quality: 'low', lightingProfile: 'low', dprCap: 0.85,
    shadowMapSize: 0, fixtureLights: 0, headlights: 0, reflectionIntensity: 0,
    headlightIntensity: 0, contactOpacity: 0.26 }),
  medium: Object.freeze({ quality: 'medium', lightingProfile: 'touch', dprCap: 1.25,
    shadowMapSize: 1024, fixtureLights: 2, headlights: 2, reflectionIntensity: 0.30,
    headlightIntensity: 18, contactOpacity: 0.23 }),
  high: Object.freeze({ quality: 'high', lightingProfile: 'desktop', dprCap: 1.5,
    shadowMapSize: 2048, fixtureLights: 4, headlights: 2, reflectionIntensity: 0.42,
    headlightIntensity: 26, contactOpacity: 0.28 }),
});

export const GRAPHICS_LABELS: Record<GraphicsPreference, string> = {
  auto: 'Auto', low: 'Low', medium: 'Medium', high: 'High',
};

export function sanitizeGraphicsPreference(value: unknown): GraphicsPreference {
  return value === 'low' || value === 'medium' || value === 'high' ? value : 'auto';
}

export function resolveGraphicsQuality(preference: GraphicsPreference, touch: boolean): GraphicsQuality {
  return preference === 'auto' ? touch ? 'medium' : 'high' : preference;
}

export function graphicsBudget(quality: GraphicsQuality): GraphicsBudget {
  return budgets[quality];
}

export function budgetForProfile(profile: LightingProfile): GraphicsBudget {
  return budgets[profile === 'desktop' ? 'high' : profile === 'touch' ? 'medium' : 'low'];
}

export function graphicsDpr(quality: GraphicsQuality): [number, number] {
  const cap = graphicsBudget(quality).dprCap;
  return [Math.min(1, cap), cap];
}

export const GRAPHICS_STORAGE_KEY = 'stem-warehouse:graphics:v1';
export type GraphicsStorage = Pick<Storage, 'getItem' | 'setItem'>;
type StorageAccess = () => GraphicsStorage;
const browserStorage: StorageAccess = () => window.localStorage;

export function loadGraphicsPreference(storage: StorageAccess = browserStorage): GraphicsPreference {
  try { return sanitizeGraphicsPreference(storage().getItem(GRAPHICS_STORAGE_KEY)); }
  catch { return 'auto'; }
}

export function saveGraphicsPreference(preference: GraphicsPreference, storage: StorageAccess = browserStorage): boolean {
  try {
    storage().setItem(GRAPHICS_STORAGE_KEY, sanitizeGraphicsPreference(preference));
    return true;
  } catch { return false; }
}
