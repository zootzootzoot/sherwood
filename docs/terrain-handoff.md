# Local handoff · Sherwood terrain

Continue the world terraforming work in zootzootzoot/sherwood on terrain/elmwood-pilot. Fetch the remote branch, check the current worktree for local changes and use an isolated worktree if needed. Preserve uncommitted work. The game pilot is commit 2ad62508cf533fc6a0187b40052b34b4877daa88, based on 73478f139540c186902474f13c5534d719b7df0c. Use the latest branch tip for the review tools.

Read the global and project AGENTS.md instructions, docs/terrain.md, docs/terrain-coverage.md and tools/terrain-map.json. Follow the swarm workflow. Coordinate workers by stable IDs and dependencies, keep implementation, integration and polish evidence separate, update denominators when scope changes, and merge working pieces promptly into the feature branch. Use the desktop browser on the Mac. No iOS Simulator.

## First local objective

Show Cory Elmwood Vale in the real game before expanding the style. Approval is outstanding. Only n_1 has an authored profile. Earlier pictures were offline Blender renders plus a double-height diagram. The cloud session could not run live WebGL. Do not claim visual acceptance or production readiness from those pictures or the CPU checks.

1. Run the three pilot checks below. Inspect any local divergence from the pilot, especially the scene, play.html script hashes and current world data.
2. Serve the repo locally with python3 -m http.server 8712 --bind 127.0.0.1 or the project's existing desktop server. Open /tools/terrain/elmwood.html for a quick scene check. It uses the real land renderer and placeholder combat inputs. This preview page was syntax checked only. Then open /play.html in an isolated browser profile and check normal gameplay. Keep existing saves intact.
3. Compare the Goldenshire to Gemwater Lake midpoint (sites 1 and 2) at road level and from above. Capture gameplay views, preferably matching the original flat route for comparison. Check movement across a tile and origin change, click targeting, camera clearance, combat on slopes, pets, effects, gathering, city approaches, ferry docks, weather and frame times. Fix concrete defects. Record evidence and unresolved issues.
4. Show the live result and ask for direction on the strength and character of the terrain. Hold the other 41 profiles until Cory approves the first example. Then swarm connected regions per docs/terrain.md, preserving distinct geology and reviewing first examples of new repeated work. Do not merge to main or deploy without instruction.

## Verification

Run from the repository root.

```sh
node tests/terrain.cjs --pilot=n_1
node tests/terrain-scene.cjs
node tools/terrain-coverage.cjs --check
```

The full node tests/terrain.cjs gate requires all 42 profiles and currently fails at Snowmoor. Initial scope is 787 items including 42 regions, 329 sites and 411 roads on three atlas worlds. The pilot records 24 implemented, 3 integrated and 0 polished. Regenerate the report with node tools/terrain-coverage.cjs after editing the evidence list.

## Optional offline reference tools

The Node scripts need @napi-rs/canvas available to Node. The Blender script uses NumPy and Cycles. Run in an empty output directory with absolute paths to the scripts. Run diagram.cjs with Node for elmwood.png. Run render.cjs with Node to generate geom.bin and leaf.png, then blender -b -P /absolute/path/to/tools/terrain/render.py in that same directory for ridge.png and path.png. These scripts overwrite their named outputs. Their materials and cameras approximate the scene for inspection.
