const controls = [
  ['W / S', '↑ / ↓', 'Drive / reverse'],
  ['A / D', '← / →', 'Steer'],
  ['Z / X', '', 'Raise / lower forks'],
  ['Space', '', 'Brake'],
  ['Shift', '', 'Precision (hold)'],
  ['Q / E', '', 'Rotate isometric view'],
  ['V', '', 'Switch camera'],
  ['R', '', 'Reset level'],
] as const;

export function DesktopControlGuide() {
  return (
    <aside className="warehouse-control-guide" aria-label="Keyboard controls" data-testid="keyboard-controls">
      <strong>Controls</strong>
      <dl>
        {controls.map(([keys, alternate, description]) => (
          <div key={keys}>
            <dt><kbd>{keys}</kbd>{alternate && <small>{alternate}</small>}</dt>
            <dd>{description}</dd>
          </div>
        ))}
      </dl>
    </aside>
  );
}
