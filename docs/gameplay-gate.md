# D06 gameplay gate — required before D07 art

Status: OWNER-ACCEPTED FOR CONTINUED DEVELOPMENT, 2026-12-06. The owner reports the game and physics work well and declares the gameplay module done, authorizing the next customization module. [Last confirmed green fl-validator run](https://github.com/vjurcutiu/fl-validator/actions/runs/47633939746) passed build and all 82 tests before the final pressure-relief and bounded camera-buffer refinements. Those newer changes still need recorded regression evidence. The individual manual checks below have not been independently recorded as all passed. This is approval to proceed, not formal release certification.

## Local validation

From the repository root in PowerShell:

    git pull
    make test
    make dev

Both Make commands prepare dependencies automatically; a separate initialization command is not needed. The test target stops on the first failure; use the individual targets (make test-unit, make test-simulation, make test-e2e, make build) for diagnosis. Stop a preview server using port 4173 before browser tests. Commit the generated package-lock.json after a successful dependency setup, and inspect npm audit output. Do not dispatch GitHub Actions.

Record exact commit, OS, Node/npm version, browser, GPU, test output and defects. Fix failures and rerun affected suites, then the full local regression suite.

## Manual playtest

- [ ] Browser opens straight into the warehouse. No menus or unrelated UI.
- [ ] Drive forward/reverse, coast and brake. Drive through aisles, approach walls and turn near obstacles. Try W/A/S/D and arrow aliases.
- [ ] Rotate Q/E through all four angles during motion. Double-tap Q or E: the camera should turn 180 degrees continuously, without pausing halfway. Rapidly tap five times before the first quarter-turn finishes: no more than two quarter-turns should be accepted. Opposite input cancels the buffered turn before reversing active motion. Confirm all held inputs release correctly when focus is lost.
- [ ] Approach the first pallet at low lift height. Insert both tines into its channels without pushing or tipping it excessively.
- [ ] Raise Z, hold, carry the load, steer gently and brake. The load remains a physical body; an aggressive maneuver can cause a believable slip or tip.
- [ ] Lift above the second pallet, align centers using Shift precision travel, lower X (Shift for fine positioning) until the upper pallet rests, and reverse until both tines are fully clear. Observe the stack for at least 5 seconds.
- [ ] Carry a pallet to the raised platform, place it, reverse away and observe that it stays supported.
- [ ] After placing a pallet on another pallet or the platform, hold X for several extra seconds. Release X and reverse with S without raising Z. Confirm both tines withdraw and the supported load remains stable. Verify normal lowering resumes once clear.
- [ ] Deliberately offset a stack enough that it topples. Confirm the bodies collide and settle instead of floating, freezing or exploding.
- [ ] Press R while driving, lifting and rotating. Verify cargo, forklift, wheel phase, lift and camera return to their initial state; still-held keys do not restart movement.
- [ ] Repeat pickup/stack/reset at least five times. Observe persistent jitter, clipping, uncontrolled acceleration, memory growth, controls and overall playability.
- [ ] Capture screenshots from the four angles, plus a successful physical stack.

Record any further handling defects, retain these manual regression cases during C01–C06, and run a fresh automated gameplay baseline before integrating the shared visual model. The owner has approved progression to customization, but do not claim formal release acceptance until the current build has the required evidence. Formal fl-validator acceptance remains D09.
