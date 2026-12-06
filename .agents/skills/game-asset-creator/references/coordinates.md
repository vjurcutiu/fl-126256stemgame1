# Coordinates and mounting

Units: metres, radians. Game and glTF local axes: +X forward, +Y up, +Z right. Origin is the mount center. Each mesh descriptor uses position relative to that center, not the entire vehicle or warehouse.

| Component | Mount center in vehicle coordinates | Allowed local size/shape |
| --- | --- | --- |
| Wheel (four) | x -0.50 or 0.45, y 0.25, z ±0.48 | radius 0.25, width 0.20, +Z spin axis; 0.0375 outward hub extension |
| Fork (two) | [1.12, 0.13, ±0.25] | [0.88, 0.10, 0.14]; lift moves up 0–1.25 |
| Cabin | [-0.22, 1.06, 0] | [0.75, 0.55, 0.74] |
| Body | [0.1625, 0.48, 0] | [1.125, 0.65, 0.90] |
| Rear | [-0.5625, 0.48, 0] | [0.325, 0.65, 0.90] |
| Mast (common) | [0.68, 0.95, 0] | [0.12, 1.65, 0.76] |

Body/rear seam in vehicle space is x = -0.40. Tine front tip x = 1.56, top y = 0.18 at rest, bottom y = 0.08. Fork spacing is 0.50 center-to-center. Wheel local y is radial vertical, z is axial. For the right wheel (side +1), local z in [-0.10, 0.1375]; left (side -1), [-0.1375, 0.10]. The tire contact radius itself remains 0.25. Wheel centers and fork centers already belong to the parent renderer. Do not bake them into an exported part.

## Blender bridge

Blender is Z-up. Author with Blender +X forward, +Z up and -Y right; export glTF using Y-up. The resulting vector is (Blender x, Blender z, -Blender y). For example a 0.88 x 0.10 x 0.14 game-space fork is a 0.88 x 0.14 x 0.10 Blender-space box, centered at (0,0,0). Bake/apply modeling transforms deliberately, keep the mount origin at world zero in the isolated export collection, and validate evaluated mesh vertices after all modifiers and object transforms. Do not normalize on import by guessing dimensions or auto-centering a model; this can shift contact surfaces. Round-trip test the actual exported file and check the same local axes.
