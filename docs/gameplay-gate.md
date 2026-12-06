# D06 gameplay gate — required before D07 art

Status: NOT PASSED. [Third completed fl-validator run](https://github.com/vjurcutiu/fl-validator/actions/runs/47633939746) passed build and all 82 tests. Hands-on driving is reported good, but over-lowering after stacking can prevent withdrawal. A pressure-relief patch and new regression tests are pending a fresh run; see [physics remediation](physics-remediation.md). Do not equate implementation checkboxes with acceptance.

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

Record handling defects and tune the physical configuration before marking this gate passed. No final art should be developed on top of a failed or untested gameplay foundation. Formal fl-validator acceptance remains D09.
