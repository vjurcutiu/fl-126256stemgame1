# Rendering budget

Existing provisional targets from C03/C05/mobile docs (not measured acceptance):

| Metric | Budget |
| --- | --- |
| Meshes per mounted part | <=24 |
| Complete forklift meshes | <=140 (four wheels, two tines, cabin, body, rear, common mast) |
| Workshop completed-frame draw calls (Three) | <=320 |
| Workshop completed-frame triangles (Three) | <=200,000 |
| Resident preview geometries after idle disposal | <=180 |
| Resident textures after idle disposal | <=8 |
| Representative accelerated desktop active preview cadence | median <=16.7 ms, p95 <=33.3 ms |
| Representative accelerated phone/tablet gameplay cadence | median <=33.3 ms, p95 <=50 ms |

The actual authored C03 descriptor maximum was 127 meshes. Verify the current value rather than treating it as permanent. For imported parts, count each rendered material primitive and actual evaluated triangle count, not just Blender object count. A provisional candidate triage cap of 5,000 triangles per mount instance is intentionally conservative; the assembled scene budget is still authoritative. Prefer low-poly geometry, shared simple materials, modest texture resolution, no unnecessary transparent layers or new post-processing. Discuss any budget exception with the owner before changing limits.

Keep one live preview canvas and its demand rendering. Do not allocate meshes/materials on each frame; swap only changed groups. Ensure geometries, materials and textures are disposed or safely cached; no ever-growing GLB or thumbnail cache. Measure repeated swaps and navigation with the existing C05 browser telemetry. Preserve desktop and mobile rendering behavior; avoid changing resolution or shadows to hide an inefficient asset without approval.

Measure active frame intervals on real representative hardware and record browser, device, viewport and commit. Headless/software-rendered Chromium tests can detect functional regressions and resource counts but are not actual-device FPS or GPU time evidence. Do not advertise validated performance until measured.
