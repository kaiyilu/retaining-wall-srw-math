# retaining-wall-srw-math

Zero-dependency TypeScript geometry and material estimation engine for **straight, convex curved, concave curved, and 360° circular segmental retaining walls (SRW)** — plus companion hardscape/masonry engines for `#57` drainage aggregate, running-bond CMU (cinder block) walls, CMU hollow-core grouting, and timber retaining walls with deadman tiebacks.

Extracted directly from the browser-local engineering engine powering [GradeWall Studio](https://retainingwallblockcalculator.com/) — runs natively in browsers and Node.js 22.6+ (`--experimental-strip-types`) with zero runtime or DOM dependencies.

---

## Key Capabilities

- **Four Wall Geometries:** Straight runs, convex curves (raised planters / outward-bowing terraces), concave curves (sunken firepits / cut banks), and 360° circular rings.
- **Exact Per-Course Batter & Setback Radius Tracking:** Course 1 starts at zero setback; course $C$ offsets horizontally by $(C - 1) \cdot s$, automatically contracting convex top-course radii inward, expanding concave radii outward, recalculating top-course cap arc length, and flagging sub-minimum inner turn radii ($R_{\min}$).
- **Annular-Sector Drainage & Base Aggregate Math:** Replaces naive rectangular $L \times W \times H$ estimates with cylindrical annular-sector area integration for curved leveling pads and `#57` clean angular drainage backfill (plus hollow-core block fill and 15% compaction/swell allowance).
- **NCMA / IRC Buried Base & Geogrid Rules:** Enforces the mandatory buried embedment course ($\ge \max(6\text{"}, H_{\text{exposed}}/10)$ and $\ge 1$ full block course) and triggers biaxial geogrid tieback layers, vertical spacing, embedment depth, and permit warnings above 4.0 ft (48") or under slope/driveway surcharges.
- **Complete Bill of Materials:** SRW units, pallets, cap blocks, running-bond half-block counts, 10 oz adhesive tubes, 4" perforated toe drain pipe (with daylight outlets every 40 ft), non-woven geotextile separation fabric, US tons / metric tonnes conversions, and DIY vs. pro installed estimates.

---

## Hardscape Engineering Equations

### 1. Annular-Sector Drainage Backfill & Leveling Pad Volume

Standard rectangular formulas ($V = L \cdot W \cdot h$) **over-order stone on convex walls** (where the drainage trench sits inside a smaller radius than the front face) and **under-order stone on concave walls** (where the drainage trench sits outside a larger radius).

For any curved arc spanning angle $\theta$ (in radians; $\theta = 2\pi$ for a 360° circle), the plan area and compacted backfill volume of an annular trench bounded by $[R_{\text{inner}}, R_{\text{outer}}]$ are:

```text
A_annulus = π · (R_outer² − R_inner²) · (θ / 2π)
V_drain   = A_annulus · h_drain · k_compaction      (k_compaction = 1.15)
```

Where $h_{\text{drain}} = \max(6\text{"},\; C_{\text{total}} \cdot h_{\text{block}} - 2\text{"})$ (stopping 2" below the cap for topsoil/cap clearance) and:

- **Convex walls (soil & stone inside the arc):**
  - $R_{\text{back}} = \max(0,\; R_{\text{base,outer}} - d_{\text{block}} - \tfrac{1}{2} S_{\text{total}})$
  - $R_{\text{outer}} = R_{\text{back}}$, $R_{\text{inner}} = \max(0,\; R_{\text{back}} - w_{\text{drain}})$
- **Concave walls (soil & stone outside the arc):**
  - $R_{\text{back}} = R_{\text{base,inner}} + d_{\text{block}} + \tfrac{1}{2} S_{\text{total}}$
  - $R_{\text{inner}} = R_{\text{back}}$, $R_{\text{outer}} = R_{\text{back}} + w_{\text{drain}}$

Bulk density conversions use standard hardscape quarry factors:
- **Compacted Base Gravel (3/4" Crusher Run / Road Base):** `1.40 US tons/yd³` (`2,800 lb/yd³` / `1.66 t/m³`)
- **Clean `#57` Angular Drainage Stone (Washed 3/4"):** `1.35 US tons/yd³` (`2,700 lb/yd³` / `1.60 t/m³`)
- **Metric Conversion:** `1 US short ton = 0.907185 metric tonnes`, `1 yd³ = 0.764555 m³`

### 2. Per-Course Batter Setback on Convex & Concave Curves

Each interlocking rear lip or pin shifts upper courses into the retained soil by $s = h_{\text{block}} \cdot \tan(\alpha)$ (or manufacturer `setbackPerCourseIn`). Across $C_{\text{total}}$ courses, Course 1 has zero offset and the top course shifts by:

```text
S_total = (C_total − 1) · s
```

- **Convex curve (retains soil inside):** radius **contracts** per course:
  `R_top_outer = R_base_outer − S_total`, `R_top_inner = R_base_inner − S_total`
- **Concave curve (retains soil outside):** radius **expands** per course:
  `R_top_inner = R_base_inner + S_total`, `R_top_outer = R_base_outer + S_total`

If the tightest inner radius (`R_top_inner` on convex, `R_base_inner` on concave) drops below the block's minimum rear-wing turning radius $R_{\min}$, `curveRadiusWarning` flips to `true` and reports the exact minimum base outer radius required.

### 3. Buried Base Course & Geogrid Rule (`> 4 ft` / IRC R404.4)

- **Mandatory Buried Base Embedment:** Per NCMA / IRC guidelines, every SRW requires at least $\max(6\text{"},\; H_{\text{exposed}} / 10)$ buried below finished grade and at least `1` full course (`buriedCourses = max(1, ceil(minEmbedIn / blockHeightIn))`). Note that 4"-tall garden blocks require **2 buried courses (8")** to clear the 6" minimum.
- **Geogrid Reinforcement & Permit Threshold:** Triggered automatically when footing-to-top or total structural height exceeds **4.0 ft (48")**, structural height exceeds 42", a `slope` or `driveway` surcharge is present, or a shallow `< 9"` garden block exceeds 30" exposed height.
  - Layers placed every 2 courses (`geogridVerticalSpacingIn = 2 × blockHeightIn`).
  - Minimum tieback embedment depth: $\max(4.0\text{ ft},\; r \cdot H_{\text{structural}})$ where $r = 0.70$ (flat), $0.75$ (slope), or $0.85$ (driveway surcharge), plus 8% roll overlap.

---

## Worked Sample Table (5 Verified Scenarios)

All figures below are verified to 4-decimal parity against the live GradeWall Studio production engine (`6"` compacted base, `12"` clean `#57` drainage zone, `10%` waste, `capIncludedInTarget: true`):

| Scenario | Block Preset | Courses (Exp + Bur) | Base → Top Outer Radius | Total Blocks / Caps | Base Gravel (yd³ / US tons) | `#57` Stone (yd³ / US tons) | 4" Pipe / Geotextile | Geogrid (`> 4 ft`) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **1. 24 ft × 3 ft Straight** | Versa-Lok 6"×16"×12" | `6` (`5 + 1`) | Straight (`3.75"` setback) | `119` / `20` | `1.02 yd³` / `1.43 tons` | `2.90 yd³` / `3.92 tons` | `32 ft` / `245 sq ft` | No (Gravity Pass) |
| **2. 30 ft × 4.5 ft Convex (180°)** | Allan Block 8"×18"×12" | `7` (`6 + 1`) | `9.55 ft → 9.13 ft` (contracts) | `162` / `22` | `1.21 yd³` / `1.69 tons` | `6.93 yd³` / `9.36 tons`\* | `39 ft` / `397 sq ft` | **Yes** (`3` layers, `389 sq ft`) |
| **3. 20 ft × 3.5 ft Concave (120°)** | Versa-Lok 6"×16"×12" | `7` (`6 + 1`) | `9.35 ft → 9.725 ft` (expands) | `116` / `17` | `0.79 yd³` / `1.11 tons` | `2.98 yd³` / `4.02 tons` | `28 ft` / `222 sq ft` | **Yes** (`3` layers, `259 sq ft`) |
| **4. 10 ft Ø Circular Ring (360°)** | Belgard 6"×12"×8" | `5` (`4 + 1`) | `5.00 ft → 4.80 ft` (contracts) | `176` / `34` | `1.04 yd³` / `1.46 tons` | `2.33 yd³` / `3.15 tons` | `40 ft` / `279 sq ft` | No (Gravity Pass) |
| **5. 12 ft × 2 ft Garden Wall** | Pavestone 4"×12"×7" | `7` (`5 + 2`) | Straight (`3.00"` setback) | `101` / `14` | `0.40 yd³` / `0.56 tons` | `1.11 yd³` / `1.50 tons` | `20 ft` / `102 sq ft` | No (Gravity Pass) |

*\*Scenario 2 (`allanblock-8x18`) includes `59.6 cu ft` of hollow-core `#57` aggregate fill in addition to the annular drainage trench.*

---

## Quick Usage

```ts
import {
  calculateSegmentalRetainingWall,
  createRetainingWallInput,
  estimateRunningBondHalfBlocks,
  usTonsToMetricTonnes,
} from "./src/index.ts";

// 30 ft × 4.5 ft convex curved hollow-core SRW wall (180° arc, 19.1 ft base OD)
const wall = calculateSegmentalRetainingWall(
  createRetainingWallInput("allanblock-8x18", {
    wallLengthFt: 30,
    exposedHeightFt: 4.5,
    shapeMode: "curved",
    curveOrientation: "convex",
    circleDiameterFt: 19.1,
    arcAngleDeg: 180,
    capIncludedInTarget: true,
  })
);

console.log({
  courses: `${wall.exposedCourses} exposed + ${wall.buriedCourses} buried = ${wall.totalCourses}`,
  blocksAndCaps: `${wall.totalBlocks} blocks (${wall.palletsNeeded} pallets), ${wall.capCount} caps`,
  halfBlocksForOpenEnds: estimateRunningBondHalfBlocks(wall.totalCourses, 2),
  radiusShiftFt: `${wall.baseOuterRadiusFt} -> ${wall.topCourseOuterRadiusFt}`,
  drainStone: `${wall.totalCleanStoneCuYd} yd³ (${wall.totalCleanStoneTons} US tons / ${usTonsToMetricTonnes(wall.totalCleanStoneTons).toFixed(2)} t)`,
  geogrid: `${wall.geogridLayers} layers @ courses [${wall.geogridCourseIndices.join(", ")}] (${wall.geogridAreaSqFt} sq ft)`,
  drainageHardware: `${wall.drainPipeLinearFt} ft pipe, ${wall.filterFabricSqFt} sq ft fabric`,
});
```

### Verification & Typecheck

Run the full test suite natively on Node.js 22.6+:

```bash
node --experimental-strip-types test/srw.test.mjs
```

Run strict TypeScript checks (zero DOM dependencies):

```bash
npm run typecheck
```

---

## Interactive Browser Calculators (Zero-Login)

This math engine powers the interactive 2D cross-section, plan-view blueprint, and PDF takeoff tools at **GradeWall Studio**:

- **Main SRW Wall Studio:** [Retaining Wall Block Calculator](https://retainingwallblockcalculator.com/) — straight, convex/concave curved, and 360° circular SRW layout with live cross-section SVG & printable contractor takeoff.
- **Aggregate & Backfill Breakdown:** [Retaining Wall Gravel & Drainage Stone Calculator](https://retainingwallblockcalculator.com/retaining-wall-gravel-calculator/) — compacted road base vs. washed `#57` stone tonnage, bulk delivery vs. 50-lb bag cost comparison, and geotextile sizing.
- **Running-Bond Concrete Masonry:** [Cinder Block (CMU) Wall Calculator](https://retainingwallblockcalculator.com/cinder-block-wall-calculator/) — stretcher/half-block counts, door & window opening deductions, Type S mortar bags, ladder wire, and lintel schedule.
- **Hollow-Core Grouting:** [CMU Block Core Fill Calculator](https://retainingwallblockcalculator.com/cmu-block-fill-calculator/) — solid vs. 16"/24"/32"/48" O.C. rebar cell grouting volume and 60-lb / 80-lb grout bag counts.
- **Wood & Tie Walls:** [Timber & Railroad Tie Retaining Wall Calculator](https://retainingwallblockcalculator.com/timber-retaining-wall-calculator/) — 6×6, 6×8, and 7×9 tie counts, rebar base pins, spikes, and deadman T-anchor stock cut-plan optimizer.

---

## License

[MIT](./LICENSE) © 2026 Kaiyi Lu / GradeWall Studio
