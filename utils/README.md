# Offline asset tools

## Tech logo sprite

`build_logo_sprite.py` writes `static/logos.svg`, the tech logos shown on chips, from a pinned Simple Icons release. It needs only the Python standard library. To add a logo, add its slug to `SLUGS`, map the tech name to it in `src/lib/content/logos.ts`, and run:

```sh
python3 utils/build_logo_sprite.py            # downloads the pinned release
python3 utils/build_logo_sprite.py --input index.mjs   # or use a local copy
```

## Island art

`generate_island_variants.py` draws the 16 Village frames for one island and packs them for PixiJS. It runs offline only. Commit what it writes; the build never runs Python.

## Setup

```sh
python3 -m venv .venv
.venv/bin/pip install -r utils/requirements.txt
```

## Generate an island

```sh
.venv/bin/python utils/generate_island_variants.py --input <ringed island png> --out static/islands/<id> --id <id> \
  --dock X,Y --lighthouse X,Y --path-row Y [--beam | --no-lighthouse]
```

- `--dock X,Y`: top of the dock, which runs 30 px south.
- `--lighthouse X,Y`: base of the lighthouse.
- `--path-row Y`: the row the villagers walk.
- `--beam`: also draw the lighthouse beam, turning once over the 16 frames. Used for Projects and Skills.
- `--no-lighthouse`: draw no lighthouse. It can't be combined with `--beam` or `--lighthouse`. Used for GitHub, LinkedIn and Experience.

Without either flag the island gets a lighthouse with no beam. The inputs live in `utils/islands/`, outside `static/`, so they are not deployed. Experience's input is `utils/islands/xp-island.png` after `--pad`; `xp-frame0-backup.png` and `xp-sheet-backup.png` there are backups of its earlier output. For Projects, Skills, GitHub and LinkedIn the input is the ringed art kept as `utils/islands/<id>-island.png`, so a re-run never starts from an already animated `frame0.png`:

```sh
.venv/bin/python utils/generate_island_variants.py --input utils/islands/projects-island.png --out static/islands/projects --id projects --dock 608,334 --lighthouse 452,92 --path-row 276 --beam
.venv/bin/python utils/generate_island_variants.py --input utils/islands/skills-island.png --out static/islands/skills --id skills --dock 512,334 --lighthouse 356,92 --path-row 276 --beam
.venv/bin/python utils/generate_island_variants.py --input utils/islands/github-island.png --out static/islands/github --id github --no-lighthouse
.venv/bin/python utils/generate_island_variants.py --input utils/islands/linkedin-island.png --out static/islands/linkedin --id linkedin --no-lighthouse
```

The three positions are in frame pixels. If you leave one out, the script guesses it from the art (dock at the shore at 70°, lighthouse at −135°, path on the row with the most path pixels) and prints what it used.

Glints and fish go in the island's water channels: water enclosed by land, or a lagoon inside the land's outline. If the art has no channel at least 9 px wide, the script stops with a message.

## Repack an existing strip

```sh
.venv/bin/python utils/generate_island_variants.py --strip <strip png> --out static/islands/<id> --id <id>
```

This skips generation, splits a horizontal strip into 16 equal frames, and packs them.

## Add the shoal ring to a flat island

```sh
.venv/bin/python utils/generate_island_variants.py --pad <flat island png> --out static/islands/<id> --id <id>
```

This adds 64 px (`SHOAL_RING_PX`) of `--deep` (`#4d80ad`) water on every side, sets any other visible pixel on the outer 1 px border to `--deep`, and writes `frame0.png` only. A 992 × 272 Projects image becomes 1120 × 400. It was used to make the Projects, Skills, GitHub and LinkedIn frames before they had sheets.

## Output

`--input` and `--strip` write three files to `--out`:

- `sheet.png`: the 16 frames in the columns × rows grid with the shortest longer side where both sides are at most 4096 px (4 × 4 for 576 px islands, 2 × 8 for Projects and Skills).
- `sheet.json`: a PixiJS spritesheet with frames `f00`…`f15` in play order, an `animations.loop` list, and `meta.image` set to `sheet.png`.
- `frame0.png`: frame 0, pixel-identical to the first sheet frame.

The script checks the grid rule with an `assert` every time it runs. `16` and `4096` must match `ISLAND_FRAMES` and `MAX_TEXTURE_PX` in `src/lib/world/constants.ts`.
