# Elmwood Vale terrain pilot

This branch is an art review checkpoint. Only Elmwood Vale has an authored profile. Its influence fades across boundaries over a 180 m difference in site distances. Keep the other 41 profiles pending review.

[Coverage and dependency graph](terrain-coverage.md) · [Atlas inventory](../tools/terrain-map.json) · [Height study at double vertical scale](elmwood.png)

## Terrain design

A folded wooded ridge shelters a hollow. Low spurs alternate along its length. The path cuts through the high points, retaining 17% of the local elevation along its centre. Broad aprons return to level ground at buildings and docks. The ocean and ferry slips retain their existing depth.

The atlas shares an absolute grid of 0.8 m triangles between drawing, actor placement and pointer picking. Each streamed tile includes one extra row on every side for normals. The cache holds up to 96 grids. Travel time, combat ranges and saved positions remain planar.

## Proposed rollout after review

1. Use the 42 named regions and road adjacencies in the inventory to design connected ridgelines. Start with Elmwood’s neighbours and check border crossings from both directions.
2. Give each landscape its own formation. Use rounded drumlins in Snowmoor, wind-shaped dunes in Tawny Sands, low hummocks and levees in the fens, a broken rim in Oldgrowth Crater and long approach spurs on Mount Highveil. Review the first of each new formation before expanding it.
3. Split regional work by connected areas. Keep one owner for shared height sampling and road cuts. Check each site apron, road approach and cross-region transition under its graph ID.
4. Compare the road and field cameras during travel, combat, gathering and return to town. Inspect steep slopes for foot sliding, ground effects, wet reflections, mist, horizon gaps and tree occlusion. Profile tile creation and frame times on desktop before merging.

## Evidence

Run from the repository root with Node. No package installation required.

- `node tests/terrain.cjs --pilot=n_1` passed. 329 centres, 411 roads, 658 seam checks, 10,836 shared grid comparisons and 294 independent ray hits. Maximum ray error was 0.038 mm rounded up. The Elmwood samples ranged from 0 to 7.84 m. The 95th percentile of 592 sampled grades on roads touching Elmwood was 5.44%. These are samples, not continuous bounds.
- `node tests/terrain-scene.cjs` passed 3,087 vertical raycasts against the actual streamed meshes at seven positions including both wharves. This uses inert Canvas drawing, placeholder combat data and no GPU.
- `node tools/terrain-coverage.cjs --check` validates report freshness. Run without the flag after updating the evidence list.
- `node tests/terrain.cjs` deliberately requires every region to have a profile. The pilot does not pass that gate. Snowmoor is first outstanding.

Full gameplay, animated foot contact, visual effects and frame times remain unverified. No new foot IK, impassable slopes, swimming or changes to other scenes are included.

## Scale review

These offline Blender views use the game's actual streamed geometry, tree and plant instances and leaf texture at a 1:1 vertical scale. The camera, light and simplified materials are for inspection. The WebGL shaders, game post-processing and characters are absent.

![Road view](path.jpg)

![Elevated view](ridge.jpg)
