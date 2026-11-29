# visual-dsa — Stage look: satin elements on a studio cove

Status: approved (grilling session, 2026-11-28) · built · stills and palette approved by the user (2026-11-28) · clips re-recorded (2026-11-28)
Builds on [visual-dsa-v1.md](./visual-dsa-v1.md) §2.6 (visual language) and §4.1
(graphics contract). Where this spec and v1 disagree about how a stage looks, this spec
wins. Stages added by [visual-dsa-v1.1.md](./visual-dsa-v1.1.md) inherit it.
Terms follow [GLOSSARY.md](../../GLOSSARY.md).

## 1. Goal and scope

- **Goal:** the stage's elements and background look finished and cinematic in
  **both** themes. Today the dark theme is a near-black void with a generic grid. The
  light theme turns muddy grey because the vignette and AgX tone mapping darken the
  near-white background. Every stage looks the same whatever its family.
- **One look everywhere the stage renders:** the player, the race page, the home page
  hero, `/embed/`, and the catalog clips and posters (re-recorded at the end). There is
  no separate "preview mode".
- **Out of scope:** overlays (the counter boxes and the caption text). The only overlay
  change is that the caption band's fade matches the new backdrop.
- **Both themes are first-class.** Each is tuned on its own. Light is not an inverted
  dark theme.

## 2. Elements: satin clay

- Same shapes as today (rounded boxes, spheres, edges). The bevel is a little softer
  and larger.
- A satin surface: soft highlights, no plastic sheen. The rim light keeps the
  silhouettes separate but no longer tints the side faces (today the side faces of
  some bars turn navy).
- **State colours per theme.** Each `VisualState` gets a light value and a dark value
  from the same hue family. Each state keeps its non-colour cues (lift, scale, glow)
  unchanged. The Legend shows the current theme's values.
- Idle becomes a lighter, less saturated neutral so the bright states stand out.
- **Contrast floor:** every state colour, idle included, reaches **≥ 3:1** contrast
  against its own theme's backdrop. This is the WCAG 1.4.11 level for non-text
  graphics.
- **Value labels** (values, `pivot` markers, balance factors) change colour and
  contrast per theme only. Font, size and placement don't change.

## 3. Background: studio cove

- A **seamless cove** replaces the infinite grid: floor and back wall blend into one
  soft gradient. The grid is **removed** entirely.
  - Light: near-white, matching the page's `#e9edf4` family, with **no grey cast**.
  - Dark: a deep ink navy, about `#0b1020` on the wall to about `#131b2e` on the floor
    near the elements. This is a little lighter than the page's `#06080e`, so the stage
    reads as a lit room set into the page.
- **Vignette and tone are tuned per theme.** The light theme must not end up darker
  than its target backdrop. Tone mapping keeps exactly one owner, as v1 §4.1 requires.
- Fog colour follows the cove, so distant elements fade into the backdrop instead of
  into a different colour.
- **Contact shadows** ground the elements on quality `medium` and `high`. On `low` there
  are no shadows, and the cove gradient alone does the grounding. `low` must still read
  fully, as v1 §4.1 requires.

## 4. Family tint

- Each family gets one **pale hue**. It tints only the **cove gradient and the rim
  light**, never an element.
- The tints have low saturation, so a tint can never be mistaken for a state colour
  (for example frontier teal or done green).
- The palette covers all 10 families from v1.1: sorting, searching, pathfinding,
  graphs, trees, dynamic programming, lists, hashing, strings, patterns. It is
  proposed during the build and approved by the user from rendered stills.
- A stage takes the family of the algorithm it shows. A race is always within one
  family.

## 5. Quality gates

- **Vitest:** a contrast test over the per-theme state colours. Every state passes
  3:1 against its theme's backdrop, so a later palette change can't quietly break the
  contrast floor.
- **Existing gates still apply:** the v1 §4.1 graphics contract (one tone-mapping owner,
  bloom only above 1.0, `?debug=nopost|nobloom|nodof`) and the Playwright smoke tests.

## 6. Acceptance criteria

- [x] Elements are satin with the larger bevel. The rim light no longer tints side faces.
- [x] Every state has a light and a dark value, the Legend follows the theme, and the
      3:1 contrast test passes.
- [x] Value labels have their colour and contrast set per theme.
- [x] The cove replaces the grid in both themes. The light theme shows no grey cast,
      and the dark theme is deep navy rather than black.
- [x] Contact shadows appear on medium and high quality and are absent on low.
- [x] Family tints are applied to the cove and rim light, and the user has approved
      the 10-hue palette.
- [x] The caption fade matches the backdrop.
- [x] **Review stills:** fixed-seed captures of the 8 stages (array, grid, graph, tree,
      table, string, linked, bucket; `scripts/stage-stills.mjs`) × 2 themes × `low` and `high` quality, side by side with the current look. The
      user has approved them.
- [x] Only after that approval: the catalog clips and posters in `public/thumbs/` are
      re-recorded.
