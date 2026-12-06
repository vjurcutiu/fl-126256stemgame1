import { GRAPHICS_LABELS, GRAPHICS_QUALITIES, sanitizeGraphicsPreference } from './graphicsQuality';
import type { GraphicsPreference, GraphicsQuality } from './graphicsQuality';

export function GraphicsQualitySelect({ preference, quality, onChange, disabled }: {
  preference: GraphicsPreference;
  quality: GraphicsQuality;
  onChange: (preference: GraphicsPreference) => void;
  disabled: boolean;
}) {
  const label = preference === 'auto' ? 'Auto (' + GRAPHICS_LABELS[quality] + ')' : GRAPHICS_LABELS[quality];
  return (
    <label className="graphics-quality-control">
      <span className="graphics-quality-caption">Graphics</span>
      <select aria-label="Graphics quality" title={'Graphics quality: ' + label}
        value={preference} disabled={disabled}
        onChange={(event) => onChange(sanitizeGraphicsPreference(event.target.value))}
        onKeyDown={(event) => {
          // Native select handles these keys; do not drive/brake/reset
          // while interacting with the graphics setting.
          event.stopPropagation();
        }}>
        <option value="auto">Auto</option>
        {GRAPHICS_QUALITIES.map((value) => <option key={value} value={value}>{GRAPHICS_LABELS[value]}</option>)}
      </select>
    </label>
  );
}
