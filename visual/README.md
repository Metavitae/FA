# FA exterior scene — v8 (2026-08-13)

Real assets, not a description. Built in response to Faro's Aug 13 Direct
Instructions (new tower asset + rembg + Ghibli aesthetic) and the "interior,
never told before" file (this exterior is step 1 of the full intended flow —
exterior → touch tower → Birdwatch interior → windows/telescope/globe/charts).

## What this is

- `tower-v8.png` — the canonical tower asset (Drive file
  `phoenix-v1.0_..._lighthouse_tower_seen_from_behind_a_view_of_-0.jpg`,
  confirmed as the one with a genuine solid black background — the other
  three "tower" candidates in Drive have grey/gradient backgrounds), cut
  with rembg (U2-Net). Clean edges, no visible box artifact.
- `exterior-composite-v8.jpg` — sky + sea (real Leonardo Phoenix 1.0
  illustration-style generations, both from Drive's "Ghibli's templates for
  FA app" folder) + a rock/island layer + the tower above, composited with
  Python/Pillow (alpha compositing + a feathered horizon blend, not
  chroma-key — matches the established "rembg, not chroma-key" rule).
- `fa-exterior-v8.html` — standalone interactive page: click the red "FA"
  button to wake the scene and sweep the beam (CSS conic-gradient rotation
  — the same beam technique already proven in the main FA dashboard, reused
  deliberately rather than reinvented).

Live preview (interactive, same file): https://claude.ai/code/artifact/636467d0-f3d0-4118-9c2e-515979510e50

## Real scope cut, flagged rather than hidden

Only tower + one rock + sky + sea are in this composite. The full 11-layer
plan from the Jul 30 session logs (2 clouds, 5 islands, 2 birds, foam,
separate sea-shimmer layer) is not built yet — those layers exist as raw,
uncut Leonardo generations in Drive's "Ghibli's templates for FA app"
folder, same as before this session. This is a real v8 (better than v7:
the tower is now the correct clean asset), not the full scene.

## Real finding: v1–v7 never actually existed in Drive

Before building this, checked "Ghibli's templates for FA app" for the prior
v1-v7 HTML builds described in the Jul 30 session logs. They aren't there —
only ~65 raw, uncut JPEG source images. Matches Faro's own Aug 6
known-issues addendum (chat-built artifacts not reaching project Drive).
This v8 was built from raw source images directly, not by editing a prior
version, because no prior version was ever actually saved anywhere
reachable.

## Not yet done

- Remaining islands/clouds/birds/foam layers.
- Merging with the functional dashboard (per the "interior, never told
  before" file — the globe/charts objects inside the Birdwatch room are
  meant to be where FA.jsx's real project data eventually lives, not a
  separate flat screen bolted to the front). No interior has been built.
- The composite is a static image; no parallax/depth or Ken Burns motion
  beyond the beam sweep.
