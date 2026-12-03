/**
 * retaining-wall-srw-math
 *
 * Zero-dependency TypeScript geometry and material estimation engine for:
 * 1. Segmental Retaining Walls (SRW) — straight, convex curved, concave curved, and 360° circular walls
 * 2. Leveling Pad & Clean #57 Drainage Stone Backfill (exact annular-sector geometry)
 * 3. Timber & Railroad Tie Retaining Walls with Deadman Tieback Cut-Plan Solver
 * 4. CMU Hollow-Core Grout Fill & Rebar Schedule
 * 5. Running-Bond Cinder Block (CMU) Walls with Half-Block, Opening & Lintel Deductions
 *
 * Extracted from GradeWall Studio (https://retainingwallblockcalculator.com/).
 * License: MIT
 */

export const FT_TO_M = 0.3048;
export const IN_TO_MM = 25.4;
export const CU_YD_TO_CU_M = 0.764555;
export const US_TON_TO_METRIC_TONNE = 0.907185;
export const SQ_FT_TO_SQ_M = 0.092903;

/** Convert short US tons (2,000 lb) to metric tonnes (1,000 kg). */
export function usTonsToMetricTonnes(usTons: number): number {
  if (!Number.isFinite(usTons)) return 0;
  return usTons * US_TON_TO_METRIC_TONNE;
}

/** Convert metric tonnes (1,000 kg) to short US tons (2,000 lb). */
export function metricTonnesToUsTons(metricTonnes: number): number {
  if (!Number.isFinite(metricTonnes)) return 0;
  return metricTonnes / US_TON_TO_METRIC_TONNE;
}

/** Convert cubic yards to cubic meters. */
export function cubicYardsToCubicMeters(yd3: number): number {
  if (!Number.isFinite(yd3)) return 0;
  return yd3 * CU_YD_TO_CU_M;
}

/** Convert cubic yards of aggregate to short US tons using material bulk density (tons/yd³). */
export function cubicYardsToUsTons(
  yd3: number,
  densityTonsPerYd3: number
): number {
  if (!Number.isFinite(yd3) || !Number.isFinite(densityTonsPerYd3)) return 0;
  return yd3 * densityTonsPerYd3;
}

/**
 * Estimate running-bond half-blocks required at open wall ends or 90° corners
 * on alternating courses (even courses). Closed 360° circular walls need 0 half-blocks.
 */
export function estimateRunningBondHalfBlocks(
  totalCourses: number,
  exposedEndsOrCorners = 2
): number {
  const courses = Math.max(0, Math.floor(totalCourses));
  const ends = Math.max(0, Math.floor(exposedEndsOrCorners));
  return Math.floor(courses / 2) * ends;
}

// ============================================================================
// 1. Segmental Retaining Wall (SRW) Geometry, Drainage & Geogrid Engine
// ============================================================================

export type BlockPresetId =
  | "pavestone-4x12"
  | "belgard-6x12"
  | "versalok-6x16"
  | "allanblock-8x18"
  | "custom";

export type SurchargeType = "none" | "slope" | "driveway";
export type WallShapeMode = "straight" | "curved" | "circular";
export type CurveOrientation = "convex" | "concave";

export function formatLenFt(ft: number, metric = false): string {
  if (!Number.isFinite(ft)) return metric ? "0.00 m" : "0.00 ft";
  return metric ? `${(ft * 0.3048).toFixed(2)} m` : `${ft.toFixed(2)} ft`;
}

export function formatDimIn(inches: number, metric = false): string {
  if (!Number.isFinite(inches)) return metric ? "0 mm" : '0"';
  return metric
    ? `${(inches * 25.4).toFixed(1)} mm`
    : `${Number(inches.toFixed(2))}"`;
}

export function formatVolYd3(yd3: number, metric = false): string {
  if (!Number.isFinite(yd3)) return metric ? "0.00 m³" : "0.00 yd³";
  return metric
    ? `${(yd3 * 0.764555).toFixed(2)} m³`
    : `${yd3.toFixed(2)} yd³`;
}

export function formatMassTons(usTons: number, metric = false): string {
  if (!Number.isFinite(usTons)) return metric ? "0.00 t" : "0.00 tons";
  return metric
    ? `${(usTons * 0.907185).toFixed(2)} t`
    : `${usTons.toFixed(2)} tons`;
}

export function formatAreaSqFt(sqft: number, metric = false): string {
  if (!Number.isFinite(sqft)) return metric ? "0.0 m²" : "0 sq ft";
  return metric
    ? `${(sqft * 0.092903).toFixed(1)} m²`
    : `${Math.round(sqft).toLocaleString()} sq ft`;
}

export interface BlockPreset {
  id: BlockPresetId;
  label: string;
  shortName: string;
  heightIn: number;
  lengthIn: number;
  depthIn: number;
  weightLbs: number;
  perPallet: number;
  hollowCoreCuFt: number;
  setbackDeg: number;
  setbackIn: number;
  unitPriceUsd: number;
  capHeightIn: number;
  capLengthIn: number;
  capWeightLbs: number;
  capPriceUsd: number;
}

export const BLOCK_PRESETS: BlockPreset[] = [
  {
    id: "versalok-6x16",
    label: '6" × 16" × 12" Standard Structural SRW (Versa-Lok Class)',
    shortName: '6"×16" Structural SRW',
    heightIn: 6,
    lengthIn: 16,
    depthIn: 12,
    weightLbs: 82,
    perPallet: 24,
    hollowCoreCuFt: 0,
    setbackDeg: 7.1,
    setbackIn: 0.75,
    unitPriceUsd: 8.9,
    capHeightIn: 3.5,
    capLengthIn: 16,
    capWeightLbs: 46,
    capPriceUsd: 7.5,
  },
  {
    id: "allanblock-8x18",
    label: '8" × 18" × 12" Hollow-Core Engineered SRW (Allan Block Class)',
    shortName: '8"×18" Hollow-Core SRW',
    heightIn: 8,
    lengthIn: 18,
    depthIn: 12,
    weightLbs: 75,
    perPallet: 40,
    hollowCoreCuFt: 0.32,
    setbackDeg: 6.0,
    setbackIn: 0.84,
    unitPriceUsd: 9.85,
    capHeightIn: 4,
    capLengthIn: 18,
    capWeightLbs: 52,
    capPriceUsd: 8.4,
  },
  {
    id: "pavestone-4x12",
    label: '4" × 12" × 7" Garden Landscape Block (Pavestone / Big-Box)',
    shortName: '4"×12" Garden Block',
    heightIn: 4,
    lengthIn: 11.75,
    depthIn: 6.75,
    weightLbs: 22,
    perPallet: 144,
    hollowCoreCuFt: 0,
    setbackDeg: 7.1,
    setbackIn: 0.5,
    unitPriceUsd: 2.65,
    capHeightIn: 3,
    capLengthIn: 12,
    capWeightLbs: 18,
    capPriceUsd: 3.25,
  },
  {
    id: "belgard-6x12",
    label: '6" × 12" × 8" Tumbled Terrace Wall Block (Belgard / Anchor)',
    shortName: '6"×12" Terrace Block',
    heightIn: 6,
    lengthIn: 12,
    depthIn: 8,
    weightLbs: 36,
    perPallet: 60,
    hollowCoreCuFt: 0,
    setbackDeg: 5.7,
    setbackIn: 0.6,
    unitPriceUsd: 4.85,
    capHeightIn: 3,
    capLengthIn: 12,
    capWeightLbs: 24,
    capPriceUsd: 4.5,
  },
  {
    id: "custom",
    label: "Custom Retaining Wall Block Dimensions",
    shortName: "Custom Block",
    heightIn: 6,
    lengthIn: 16,
    depthIn: 12,
    weightLbs: 72,
    perPallet: 36,
    hollowCoreCuFt: 0,
    setbackDeg: 7.1,
    setbackIn: 0.75,
    unitPriceUsd: 7.5,
    capHeightIn: 3.5,
    capLengthIn: 16,
    capWeightLbs: 42,
    capPriceUsd: 6.5,
  },
];

export interface RetainingWallInput {
  wallLengthFt: number;
  exposedHeightFt: number;
  blockHeightIn: number;
  blockLengthIn: number;
  blockDepthIn: number;
  blockWeightLbs: number;
  blocksPerPallet: number;
  hollowCoreCuFt: number;
  setbackDeg: number;
  setbackPerCourseIn?: number;
  unitPriceUsd: number;
  includeCapCourse: boolean;
  capIncludedInTarget?: boolean;
  capHeightIn: number;
  capLengthIn: number;
  capWeightLbs: number;
  capPriceUsd: number;
  baseDepthIn: number;
  drainageWidthIn: number;
  wastePercent: number;
  surcharge: SurchargeType;
  shapeMode?: WallShapeMode;
  curveOrientation?: CurveOrientation;
  circleDiameterFt?: number;
  arcAngleDeg?: number;
}

export interface RetainingWallResult {
  exposedCourses: number;
  buriedCourses: number;
  totalCourses: number;
  minRequiredEmbedIn: number;
  buriedDepthIn: number;
  actualExposedHeightIn: number;
  totalStructuralHeightIn: number;
  totalFootingToTopIn: number;
  faceAreaSqFt: number;
  blocksPerCourse: number;
  rawBlocks: number;
  totalBlocks: number;
  palletsNeeded: number;
  exactPallets: number;
  topCapArcLengthFt: number;
  capCount: number;
  adhesiveTubes10oz: number;
  trenchWidthIn: number;
  compactionSwellFactor: number;
  baseDensityTonsPerYd3: number;
  drainDensityTonsPerYd3: number;
  curveOrientation: CurveOrientation;
  padInnerRadiusFt: number;
  padOuterRadiusFt: number;
  drainInnerRadiusFt: number;
  drainOuterRadiusFt: number;
  baseAreaSqFt: number;
  drainAreaSqFt: number;
  baseNeatCuFt: number;
  baseCuFt: number;
  baseCuYd: number;
  baseTons: number;
  baseBags50Lb: number;
  drainageHeightIn: number;
  drainageZoneCuFt: number;
  coreFillCuFt: number;
  totalCleanStoneCuFt: number;
  totalCleanStoneCuYd: number;
  totalCleanStoneTons: number;
  cleanStoneBags50Lb: number;
  daylightOutletsCount: number;
  drainPipeLinearFt: number;
  filterFabricSqFt: number;
  requiresPermitCheck: boolean;
  requiresGeogrid: boolean;
  codeStatusTitle: string;
  codeStatusReason: string;
  geogridLayers: number;
  geogridCourseIndices: number[];
  geogridVerticalSpacingIn: number;
  geogridEmbedmentFt: number;
  geogridAreaSqFt: number;
  geogridRolls200SqFt: number;
  setbackPerCourseIn: number;
  effectiveSetbackDeg: number;
  totalSetbackIn: number;
  baseOuterRadiusFt: number;
  baseInnerRadiusFt: number;
  topCourseOuterRadiusFt: number;
  topCourseInnerRadiusFt: number;
  minBlockTurnRadiusFt: number;
  minRequiredOuterRadiusFt: number;
  curveRadiusWarning: boolean;
  curveWarningReason: string | null;
  blocksWeightLbs: number;
  capsWeightLbs: number;
  aggregateWeightLbs: number;
  totalProjectWeightLbs: number;
  totalProjectWeightTons: number;
  diyMaterialEstimateUsd: number;
  proInstalledLowUsd: number;
  proInstalledHighUsd: number;
}

export function calculateSegmentalRetainingWall(
  input: RetainingWallInput
): RetainingWallResult {
  const shapeMode = input.shapeMode || "straight";
  const curveOrientation: CurveOrientation = input.curveOrientation || "convex";
  const circleDiaFt = Math.max(2, input.circleDiameterFt || 10);
  const arcDeg =
    shapeMode === "circular"
      ? 360
      : Math.max(10, Math.min(360, input.arcAngleDeg || 180));
  const sectorFraction = shapeMode === "circular" ? 1 : arcDeg / 360;

  const exposedInTarget = Math.max(4, input.exposedHeightFt * 12);
  const bH = Math.max(2, input.blockHeightIn);
  const bL = Math.max(4, input.blockLengthIn);
  const bD = Math.max(4, input.blockDepthIn);
  const bDFt = bD / 12;
  const capH = input.includeCapCourse ? Math.max(1, input.capHeightIn) : 0;
  const capL = Math.max(4, input.capLengthIn);
  const wasteFactor = 1 + Math.max(0, input.wastePercent) / 100;

  const netBlockExposedTargetIn = Math.max(bH, exposedInTarget - capH);
  const exposedCourses = input.capIncludedInTarget
    ? Math.max(1, Math.round(netBlockExposedTargetIn / bH))
    : Math.max(1, Math.ceil(netBlockExposedTargetIn / bH));

  // NCMA / IRC minimum buried embedment: max(6", exposedHeight / 10) and >= 1 full course
  const minRequiredEmbedIn = Number(Math.max(6, exposedInTarget / 10).toFixed(2));
  const buriedCourses = Math.max(1, Math.ceil(minRequiredEmbedIn / bH));
  const buriedDepthIn = buriedCourses * bH;

  const totalCourses = exposedCourses + buriedCourses;
  const actualExposedHeightIn = exposedCourses * bH + capH;
  const totalStructuralHeightIn = totalCourses * bH + capH;
  const baseDepthIn = Math.max(3, input.baseDepthIn);
  const totalFootingToTopIn = totalStructuralHeightIn + baseDepthIn;

  // Course setback batter
  const setbackPerCourseIn =
    typeof input.setbackPerCourseIn === "number" &&
    Number.isFinite(input.setbackPerCourseIn)
      ? Math.max(0, input.setbackPerCourseIn)
      : bH * Math.tan((Math.max(0, input.setbackDeg) * Math.PI) / 180);
  const effectiveSetbackDeg = Number(
    ((Math.atan2(setbackPerCourseIn, bH) * 180) / Math.PI).toFixed(2)
  );
  const rawTotalSetbackIn = setbackPerCourseIn * Math.max(0, totalCourses - 1);
  const totalSetbackIn = Number(rawTotalSetbackIn.toFixed(4));
  const rawTotalSetbackFt = rawTotalSetbackIn / 12;
  const avgCourseSetbackFt = rawTotalSetbackFt * 0.5;

  // Curved Arc & 360° Circle Minimum Radius (R_min) + Top-Course Radius (R_top)
  // Exact unrounded IEEE-754 double-precision geometry: Course 1 has 0 setback; Course C has (C - 1) * setbackPerCourseIn!
  // Convex = Raised Planter / Tree Ring (retains soil & gravel INSIDE curve; setback steps inward)
  // Concave = Sunken Firepit / Cut Bank (retains soil & gravel OUTSIDE curve; setback steps outward)
  const wingTaperIn = Math.max(1.25, bL * 0.14);
  const rawMinBlockTurnRadiusFt = Math.max(
    2.5,
    (bL * bD) / (2 * wingTaperIn * 12)
  );
  const minBlockTurnRadiusFt = Number(rawMinBlockTurnRadiusFt.toFixed(4));

  let rawBaseOuterFt: number;
  let rawBaseInnerFt: number;
  let rawTopOuterFt: number;
  let rawTopInnerFt: number;

  if (curveOrientation === "concave") {
    rawBaseInnerFt = Math.max(0, circleDiaFt / 2);
    rawBaseOuterFt = rawBaseInnerFt + bDFt;
    rawTopInnerFt = rawBaseInnerFt + rawTotalSetbackFt;
    rawTopOuterFt = rawBaseOuterFt + rawTotalSetbackFt;
  } else {
    rawBaseOuterFt = Math.max(0, circleDiaFt / 2);
    rawBaseInnerFt = Math.max(0, rawBaseOuterFt - bDFt);
    rawTopOuterFt = Math.max(0, rawBaseOuterFt - rawTotalSetbackFt);
    rawTopInnerFt = Math.max(0, rawBaseInnerFt - rawTotalSetbackFt);
  }

  const rawMinRequiredOuterFt =
    curveOrientation === "concave"
      ? rawMinBlockTurnRadiusFt + bDFt
      : rawMinBlockTurnRadiusFt + bDFt + rawTotalSetbackFt;

  const rawTightestInnerFt =
    curveOrientation === "concave" ? rawBaseInnerFt : rawTopInnerFt;

  // Strict unrounded boundary test: 6.708 ft OD -> rawTopInnerFt = 2.499833... ft < 2.500000 ft -> WARNING!
  const curveRadiusWarning =
    shapeMode !== "straight" &&
    rawTightestInnerFt < rawMinBlockTurnRadiusFt - 1e-12;

  // Conservative ceiling to 6 decimals on minRequiredOuterRadiusFt so sub-millimeter critical sweeps (e.g. 6.708333 vs 6.708334 ft) remain 100% consistent!
  const minRequiredOuterRadiusFt =
    Math.ceil(rawMinRequiredOuterFt * 1000000 - 1e-9) / 1000000;

  // Preserve up to 6 decimals whenever non-zero, and never round across displayedLimit!
  const roundRadiusSafe = (
    rawVal: number,
    displayedLimit: number,
    isWarn: boolean
  ) => {
    const r6 = Number(rawVal.toFixed(6));
    if (isWarn && r6 >= displayedLimit) {
      return Math.floor(rawVal * 1000000) / 1000000;
    }
    if (!isWarn && r6 < displayedLimit) {
      return Math.ceil(rawVal * 1000000) / 1000000;
    }
    return r6;
  };

  const baseOuterRadiusFt = roundRadiusSafe(
    rawBaseOuterFt,
    minRequiredOuterRadiusFt,
    curveRadiusWarning
  );
  const baseInnerRadiusFt =
    curveOrientation === "concave"
      ? roundRadiusSafe(
          rawBaseInnerFt,
          minBlockTurnRadiusFt,
          curveRadiusWarning
        )
      : Number(rawBaseInnerFt.toFixed(3));
  const topCourseOuterRadiusFt = Number(rawTopOuterFt.toFixed(3));
  const topCourseInnerRadiusFt =
    curveOrientation === "convex"
      ? roundRadiusSafe(
          rawTopInnerFt,
          minBlockTurnRadiusFt,
          curveRadiusWarning
        )
      : Number(rawTopInnerFt.toFixed(3));

  const lenFt =
    shapeMode === "straight"
      ? Math.max(2, input.wallLengthFt)
      : curveOrientation === "concave"
      ? Math.max(
          0.5,
          Math.PI * (rawBaseOuterFt + rawTopOuterFt) * sectorFraction
        )
      : Math.max(0.5, Math.PI * circleDiaFt * sectorFraction);

  const fmtR = (val: number) => {
    if (Math.abs(val * 1000 - Math.round(val * 1000)) < 1e-7) {
      return val.toFixed(3);
    }
    return val.toFixed(6).replace(/0+$/, "");
  };

  const curveWarningReason = curveRadiusWarning
    ? curveOrientation === "concave"
      ? `CURVE RADIUS WARNING: Concave base inner radius R_inner = ${fmtR(baseInnerRadiusFt)} ft (${(rawBaseInnerFt * 12).toFixed(2)}") < R_min = ${minBlockTurnRadiusFt.toFixed(2)} ft (${(rawMinBlockTurnRadiusFt * 12).toFixed(2)}"; base outer ${fmtR(baseOuterRadiusFt)} ft < ${fmtR(minRequiredOuterRadiusFt)} ft min outer)! Knock off block side-wings & radial-saw cut cap stones.`
      : `CURVE RADIUS WARNING: Base outer radius ${fmtR(baseOuterRadiusFt)} ft (${(rawBaseOuterFt * 12).toFixed(2)}") shrinks by ${bD}" depth + ${totalSetbackIn}" setback (${totalCourses - 1} steps) to R_top_inner = ${fmtR(topCourseInnerRadiusFt)} ft (${(rawTopInnerFt * 12).toFixed(2)}") < R_min = ${minBlockTurnRadiusFt.toFixed(2)} ft (min base outer R = ${fmtR(minRequiredOuterRadiusFt)} ft)! Knock off rear block wings & radial-saw cut cap stones.`
    : null;

  const blocksPerCourse = Math.ceil((lenFt * 12) / bL);
  const rawBlocks = blocksPerCourse * totalCourses;
  const totalBlocks = Math.ceil(rawBlocks * wasteFactor);
  const perPallet = Math.max(1, input.blocksPerPallet);
  const exactPallets = Number((totalBlocks / perPallet).toFixed(2));
  const palletsNeeded = Math.ceil(totalBlocks / perPallet);

  // Exact cap count along actual top-course circumference / arc length!
  const topCapArcLengthFt =
    shapeMode === "straight"
      ? lenFt
      : Number(
          Math.max(
            0.5,
            Math.PI * (topCourseOuterRadiusFt * 2) * sectorFraction
          ).toFixed(2)
        );

  const capCount = input.includeCapCourse
    ? Math.ceil(((topCapArcLengthFt * 12) / capL) * wasteFactor)
    : 0;

  // Landscape block adhesive: 1 x 10oz cartridge per 22 linear ft (top block row + cap row)
  const gluedLinearFt =
    lenFt + (input.includeCapCourse ? topCapArcLengthFt : 0);
  const adhesiveTubes10oz = Math.max(1, Math.ceil(gluedLinearFt / 22));

  // Leveling Pad & Clean #57 Drainage Stone:
  // Straight run uses L * W; Curved Arc & 360° Circle use exact cylindrical sector / annulus area!
  const trenchWidthIn = Number((bD + 12).toFixed(2));
  const drainWidthIn = Math.max(6, input.drainageWidthIn);
  const drainWidthFt = drainWidthIn / 12;
  const compactionSwellFactor = 1.15;
  const baseDensityTonsPerYd3 = 1.4; // 2,800 lbs/yd3 (1.66 t/m3)
  const drainDensityTonsPerYd3 = 1.35; // 2,700 lbs/yd3 (1.60 t/m3)

  let padInnerRadiusFt = 0;
  let padOuterRadiusFt = 0;
  let drainInnerRadiusFt = 0;
  let drainOuterRadiusFt = 0;
  let baseAreaSqFt: number;
  let drainAreaSqFt: number;

  if (shapeMode === "straight") {
    baseAreaSqFt = lenFt * (trenchWidthIn / 12);
    drainAreaSqFt = lenFt * drainWidthFt;
  } else if (curveOrientation === "convex") {
    // Convex / Raised Planter: outer face at R_outer = circleDiaFt / 2; soil & gravel INSIDE curve
    const rOuter = circleDiaFt / 2;
    padOuterRadiusFt = rOuter + 0.5;
    padInnerRadiusFt = Math.max(0, rOuter - bDFt - 0.5);
    baseAreaSqFt =
      sectorFraction *
      Math.PI *
      (padOuterRadiusFt * padOuterRadiusFt -
        padInnerRadiusFt * padInnerRadiusFt);

    const rBack = Math.max(0, rOuter - bDFt - avgCourseSetbackFt);
    const rCore = Math.max(0, rBack - drainWidthFt);
    drainOuterRadiusFt = rBack;
    drainInnerRadiusFt = rCore;
    drainAreaSqFt =
      sectorFraction * Math.PI * (rBack * rBack - rCore * rCore);
  } else {
    // Concave / Sunken Firepit: inner front face at R_inner = circleDiaFt / 2; soil & gravel OUTSIDE curve
    const rInner = circleDiaFt / 2;
    const rOuterBlockBase = rInner + bDFt;
    padInnerRadiusFt = Math.max(0, rInner - 0.5);
    padOuterRadiusFt = rOuterBlockBase + 0.5;
    baseAreaSqFt =
      sectorFraction *
      Math.PI *
      (padOuterRadiusFt * padOuterRadiusFt -
        padInnerRadiusFt * padInnerRadiusFt);

    const rBack = rOuterBlockBase + avgCourseSetbackFt;
    const rDrainOut = rBack + drainWidthFt;
    drainInnerRadiusFt = rBack;
    drainOuterRadiusFt = rDrainOut;
    drainAreaSqFt =
      sectorFraction * Math.PI * (rDrainOut * rDrainOut - rBack * rBack);
  }

  const baseNeatCuFt = baseAreaSqFt * (baseDepthIn / 12);
  const baseCuFtRaw = baseNeatCuFt * compactionSwellFactor;
  const baseCuYdExact = baseCuFtRaw / 27;
  const baseCuYd =
    baseCuYdExact > 0
      ? Math.max(0.01, Number(baseCuYdExact.toFixed(2)))
      : 0;
  const baseTons =
    baseCuYd > 0
      ? Math.max(0.01, Number((baseCuYd * baseDensityTonsPerYd3).toFixed(2)))
      : 0;
  const baseBags50Lb =
    baseCuFtRaw > 0
      ? Math.max(
          1,
          Math.ceil(((baseCuYdExact * baseDensityTonsPerYd3) * 2000) / 50)
        )
      : 0;

  // Clean 3/4" (#57) Angular Drainage Stone Zone Behind Wall + Hollow Core Fill
  const drainageHeightIn = Math.max(6, totalCourses * bH - 2);
  const drainageZoneCuFt =
    drainAreaSqFt * (drainageHeightIn / 12) * compactionSwellFactor;
  const coreFillCuFt =
    Math.max(0, input.hollowCoreCuFt) * totalBlocks * compactionSwellFactor;
  const totalCleanStoneCuFtRaw = drainageZoneCuFt + coreFillCuFt;
  const cleanStoneCuYdExact = totalCleanStoneCuFtRaw / 27;
  const totalCleanStoneCuYd =
    cleanStoneCuYdExact > 0
      ? Math.max(0.01, Number(cleanStoneCuYdExact.toFixed(2)))
      : 0;
  const totalCleanStoneTons =
    totalCleanStoneCuYd > 0
      ? Math.max(
          0.01,
          Number((totalCleanStoneCuYd * drainDensityTonsPerYd3).toFixed(2))
        )
      : 0;
  const cleanStoneBags50Lb =
    totalCleanStoneCuFtRaw > 0
      ? Math.max(
          1,
          Math.ceil(
            ((cleanStoneCuYdExact * drainDensityTonsPerYd3) * 2000) / 50
          )
        )
      : 0;

  // Perforated 4" toe drain pipe + daylight outlet every 40 ft (30-50 ft NCMA rule)
  const daylightOutletsCount = Math.max(1, Math.ceil(lenFt / 40));
  const drainPipeLinearFt = Math.ceil(lenFt + daylightOutletsCount * 8);

  // Non-woven geotextile separation fabric wrapping trench back, soil face, and top fold (+10% overlap)
  const wrapPerimeterFt =
    trenchWidthIn / 12 + (totalStructuralHeightIn / 12) * 1.6 + 2;
  const filterFabricSqFt = Math.ceil(lenFt * wrapPerimeterFt * 1.1);

  // Structural & IRC R404.4 (> 4.0 ft / 48" or Surcharge) Evaluation
  const gardenBlockOverHeight = bD < 9 && actualExposedHeightIn > 30;
  const overFourFeet =
    totalStructuralHeightIn > 48.001 || totalFootingToTopIn > 48.001;
  const requiresGeogrid =
    totalStructuralHeightIn > 42 ||
    overFourFeet ||
    input.surcharge !== "none" ||
    gardenBlockOverHeight;
  const requiresPermitCheck =
    overFourFeet ||
    input.surcharge !== "none" ||
    gardenBlockOverHeight ||
    requiresGeogrid;

  let codeStatusTitle =
    'PASS — Gravity Wall Tier (<= 4.0 ft / 48" Footing-to-Top, Flat Grade)';
  let codeStatusReason =
    'Footing-to-top height is <= 48 inches (1.22 m) under IRC R105.2 #3 / R404.4 with zero surcharge. Confirm local municipal setback & HOA rules before digging.';

  if (overFourFeet || input.surcharge !== "none") {
    codeStatusTitle =
      "STRUCTURAL PERMIT & GEOGRID REQUIRED (> 4.0 ft / Surcharge)";
    codeStatusReason =
      input.surcharge === "driveway"
        ? "Vehicle / driveway surcharge adds active lateral load (IRC R404.4). Engineered biaxial geogrid layers and municipal building permit review are required."
        : input.surcharge === "slope"
        ? "Sloped hillside backfill increases active earth wedge pressure. Geogrid tieback layers and local engineering review are required."
        : `Total wall height (${(totalStructuralHeightIn / 12).toFixed(2)} ft structural / ${(totalFootingToTopIn / 12).toFixed(2)} ft footing-to-top) exceeds 4.0 ft (1.22 m). IRC R404.4 requires a building permit and PE-stamped geogrid design.`;
  } else if (gardenBlockOverHeight) {
    codeStatusTitle =
      'ENGINEERING WARNING — Small Garden Block Exceeds 30" Safe Gravity Height';
    codeStatusReason =
      'Lightweight 7"-8" deep garden blocks cap out around 24"-30" exposed height. Upgrade to a 12"-deep structural SRW block (Versa-Lok / Allan Block) or install geogrid.';
  } else if (requiresGeogrid) {
    codeStatusTitle =
      'ENGINEERING WARNING — Geogrid Reinforcement Required (> 42" Structural Wall)';
    codeStatusReason =
      "Structural wall height exceeds 42 inches. Install biaxial geogrid tieback reinforcement and verify local municipal permit thresholds before excavation.";
  }

  const geogridVerticalSpacingIn = Number((bH * 2).toFixed(1));
  const geogridLayers = requiresGeogrid
    ? Math.max(1, Math.floor((totalCourses - 1) / 2))
    : 0;
  const geogridCourseIndices: number[] =
    requiresGeogrid && geogridLayers > 0
      ? Array.from({ length: geogridLayers }, (_, idx) => {
          if (geogridLayers === 1 && totalCourses <= 2) return 1;
          const joint = (idx + 1) * 2;
          return Math.max(1, Math.min(totalCourses - 1, joint));
        })
      : [];
  // Minimum geogrid embedment >= max(4.0 ft, 0.70 * totalHeight) per NCMA / AASHTO
  const embedRatio =
    input.surcharge === "driveway"
      ? 0.85
      : input.surcharge === "slope"
      ? 0.75
      : 0.7;
  const geogridEmbedmentFt = requiresGeogrid
    ? Math.max(
        4.0,
        Number(((totalStructuralHeightIn / 12) * embedRatio).toFixed(2))
      )
    : 0;
  const geogridAreaSqFt = requiresGeogrid
    ? Math.ceil(geogridLayers * lenFt * geogridEmbedmentFt * 1.08)
    : 0;
  const geogridRolls200SqFt = requiresGeogrid
    ? Math.max(1, Math.ceil(geogridAreaSqFt / 200))
    : 0;

  const blocksWeightLbs = Math.round(totalBlocks * input.blockWeightLbs);
  const capsWeightLbs = Math.round(capCount * input.capWeightLbs);
  const aggregateWeightLbs = Math.round(
    (baseTons + totalCleanStoneTons) * 2000
  );
  const totalProjectWeightLbs =
    blocksWeightLbs + capsWeightLbs + aggregateWeightLbs;
  const totalProjectWeightTons = Number(
    (totalProjectWeightLbs / 2000).toFixed(2)
  );

  const faceAreaSqFt = Number(
    (lenFt * (totalStructuralHeightIn / 12)).toFixed(1)
  );

  const blocksCost = totalBlocks * input.unitPriceUsd;
  const capsCost = capCount * input.capPriceUsd;
  const gravelCost = (baseTons + totalCleanStoneTons) * 58 + 135;
  const accessoriesCost =
    adhesiveTubes10oz * 8.5 +
    Math.ceil(drainPipeLinearFt / 10) * 14 +
    filterFabricSqFt * 0.28 +
    geogridAreaSqFt * 0.65 +
    95;
  const diyMaterialEstimateUsd = Math.round(
    blocksCost + capsCost + gravelCost + accessoriesCost
  );

  const proRateLow = requiresGeogrid ? 58 : 44;
  const proRateHigh = requiresGeogrid ? 92 : 72;
  const proInstalledLowUsd = Math.round(faceAreaSqFt * proRateLow);
  const proInstalledHighUsd = Math.round(faceAreaSqFt * proRateHigh);

  return {
    exposedCourses,
    buriedCourses,
    totalCourses,
    minRequiredEmbedIn,
    buriedDepthIn: Number(buriedDepthIn.toFixed(2)),
    actualExposedHeightIn: Number(actualExposedHeightIn.toFixed(2)),
    totalStructuralHeightIn: Number(totalStructuralHeightIn.toFixed(2)),
    totalFootingToTopIn: Number(totalFootingToTopIn.toFixed(2)),
    faceAreaSqFt,
    blocksPerCourse,
    rawBlocks,
    totalBlocks,
    palletsNeeded,
    exactPallets,
    topCapArcLengthFt: Number(topCapArcLengthFt.toFixed(2)),
    capCount,
    adhesiveTubes10oz,
    trenchWidthIn,
    compactionSwellFactor,
    baseDensityTonsPerYd3,
    drainDensityTonsPerYd3,
    curveOrientation,
    padInnerRadiusFt: Number(padInnerRadiusFt.toFixed(2)),
    padOuterRadiusFt: Number(padOuterRadiusFt.toFixed(2)),
    drainInnerRadiusFt: Number(drainInnerRadiusFt.toFixed(2)),
    drainOuterRadiusFt: Number(drainOuterRadiusFt.toFixed(2)),
    baseAreaSqFt: Number(baseAreaSqFt.toFixed(2)),
    drainAreaSqFt: Number(drainAreaSqFt.toFixed(2)),
    baseNeatCuFt: Number(baseNeatCuFt.toFixed(2)),
    baseCuFt: Number(baseCuFtRaw.toFixed(1)),
    baseCuYd,
    baseTons,
    baseBags50Lb,
    drainageHeightIn: Number(drainageHeightIn.toFixed(1)),
    drainageZoneCuFt: Number(drainageZoneCuFt.toFixed(1)),
    coreFillCuFt: Number(coreFillCuFt.toFixed(1)),
    totalCleanStoneCuFt: Number(totalCleanStoneCuFtRaw.toFixed(1)),
    totalCleanStoneCuYd,
    totalCleanStoneTons,
    cleanStoneBags50Lb,
    daylightOutletsCount,
    drainPipeLinearFt,
    filterFabricSqFt,
    requiresPermitCheck,
    requiresGeogrid,
    codeStatusTitle,
    codeStatusReason,
    geogridLayers,
    geogridCourseIndices,
    geogridVerticalSpacingIn,
    geogridEmbedmentFt,
    geogridAreaSqFt,
    geogridRolls200SqFt,
    setbackPerCourseIn: Number(setbackPerCourseIn.toFixed(3)),
    effectiveSetbackDeg,
    totalSetbackIn,
    baseOuterRadiusFt,
    baseInnerRadiusFt,
    topCourseOuterRadiusFt,
    topCourseInnerRadiusFt,
    minBlockTurnRadiusFt,
    minRequiredOuterRadiusFt,
    curveRadiusWarning,
    curveWarningReason,
    blocksWeightLbs,
    capsWeightLbs,
    aggregateWeightLbs,
    totalProjectWeightLbs,
    totalProjectWeightTons,
    diyMaterialEstimateUsd,
    proInstalledLowUsd,
    proInstalledHighUsd,
  };
}

// ============================================================================
// 2. Retaining Wall Gravel (Base Trench + Clean Drainage Backfill + Core Fill)
// ============================================================================

export interface GravelCalcInput {
  wallLengthFt: number;
  totalWallHeightFt: number;
  trenchWidthIn: number;
  compactedBaseDepthIn: number;
  compactionFactorPct: number;
  drainageBackfillWidthIn: number;
  includeHollowCoreFill: boolean;
  hollowBlockCount: number;
  cuFtPerBlockCore: number;
  bulkPricePerTonUsd: number;
  deliveryFeeUsd: number;
  bagPrice50LbUsd: number;
}

export interface GravelCalcResult {
  baseCompactCuFt: number;
  baseOrderCuFt: number;
  baseOrderCuYd: number;
  baseOrderTons: number;
  drainZoneCuFt: number;
  coreFillCuFt: number;
  cleanStoneCuFt: number;
  cleanStoneCuYd: number;
  cleanStoneTons: number;
  combinedCuYd: number;
  combinedTons: number;
  bags50LbTotal: number;
  bulkDeliveredCostUsd: number;
  baggedStoreCostUsd: number;
  bulkSavingsUsd: number;
  daylightOutletsCount: number;
  drainPipeFt: number;
  geotextileSqFt: number;
  requiresPermitWarning: boolean;
}

export function calculateRetainingWallGravel(
  input: GravelCalcInput
): GravelCalcResult {
  const len = Math.max(2, input.wallLengthFt);
  const hFt = Math.max(1, input.totalWallHeightFt);
  const trenchW = Math.max(10, input.trenchWidthIn);
  const baseD = Math.max(3, input.compactedBaseDepthIn);
  const compMult = 1 + Math.max(0, input.compactionFactorPct) / 100;

  const baseCompactCuFt = len * (trenchW / 12) * (baseD / 12);
  const baseOrderCuFt = baseCompactCuFt * compMult;
  const baseOrderCuYd = Number((baseOrderCuFt / 27).toFixed(2));
  const baseOrderTons = Number((baseOrderCuYd * 1.4).toFixed(2)); // 1.40 tons/yd3 crusher run

  const drainW = Math.max(6, input.drainageBackfillWidthIn);
  const effectiveDrainHeightFt = Math.max(0.5, hFt - 2 / 12);
  const drainZoneCuFt = len * (drainW / 12) * effectiveDrainHeightFt * compMult;
  const coreFillCuFt = input.includeHollowCoreFill
    ? Math.max(0, input.hollowBlockCount) *
      Math.max(0, input.cuFtPerBlockCore) *
      compMult
    : 0;

  const cleanStoneCuFt = drainZoneCuFt + coreFillCuFt;
  const cleanStoneCuYd = Number((cleanStoneCuFt / 27).toFixed(2));
  const cleanStoneTons = Number((cleanStoneCuYd * 1.35).toFixed(2)); // 1.35 tons/yd3 washed #57

  const combinedCuYd = Number((baseOrderCuYd + cleanStoneCuYd).toFixed(2));
  const combinedTons = Number((baseOrderTons + cleanStoneTons).toFixed(2));

  const bags50LbTotal = Math.ceil((combinedTons * 2000) / 50);
  const bulkDeliveredCostUsd = Math.round(
    combinedTons * input.bulkPricePerTonUsd + input.deliveryFeeUsd
  );
  const baggedStoreCostUsd = Math.round(bags50LbTotal * input.bagPrice50LbUsd);
  const bulkSavingsUsd = baggedStoreCostUsd - bulkDeliveredCostUsd;

  const daylightOutletsCount = Math.max(1, Math.ceil(len / 40));
  const drainPipeFt = Math.ceil(len + daylightOutletsCount * 8);
  const geotextileSqFt = Math.ceil(len * (hFt * 1.6 + trenchW / 12 + 2) * 1.1);
  const requiresPermitWarning = hFt > 4.001;

  return {
    baseCompactCuFt: Number(baseCompactCuFt.toFixed(1)),
    baseOrderCuFt: Number(baseOrderCuFt.toFixed(1)),
    baseOrderCuYd,
    baseOrderTons,
    drainZoneCuFt: Number(drainZoneCuFt.toFixed(1)),
    coreFillCuFt: Number(coreFillCuFt.toFixed(1)),
    cleanStoneCuFt: Number(cleanStoneCuFt.toFixed(1)),
    cleanStoneCuYd,
    cleanStoneTons,
    combinedCuYd,
    combinedTons,
    bags50LbTotal,
    bulkDeliveredCostUsd,
    baggedStoreCostUsd,
    bulkSavingsUsd,
    daylightOutletsCount,
    drainPipeFt,
    geotextileSqFt,
    requiresPermitWarning,
  };
}

// ============================================================================
// 3. Timber & Railroad Tie Retaining Wall Calculator
// ============================================================================

export type TimberProfileId = "6x6-pt" | "6x8-pt" | "7x9-tie";

export interface TimberProfile {
  id: TimberProfileId;
  label: string;
  actualHeightIn: number;
  actualDepthIn: number;
  stockLengthFt: number;
  weightPerTimberLbs: number;
  pricePerTimberUsd: number;
}

export const TIMBER_PROFILES: TimberProfile[] = [
  {
    id: "6x6-pt",
    label: '6×6 Pressure-Treated Ground Contact (5.5" × 5.5" × 8 ft)',
    actualHeightIn: 5.5,
    actualDepthIn: 5.5,
    stockLengthFt: 8,
    weightPerTimberLbs: 68,
    pricePerTimberUsd: 26.5,
  },
  {
    id: "6x8-pt",
    label: '6×8 Structural Landscape Timber (5.5" × 7.5" × 8 ft)',
    actualHeightIn: 5.5,
    actualDepthIn: 7.5,
    stockLengthFt: 8,
    weightPerTimberLbs: 92,
    pricePerTimberUsd: 36.0,
  },
  {
    id: "7x9-tie",
    label: '7×9 Hardwood Railroad Tie (7.0" × 9.0" × 8.5 ft)',
    actualHeightIn: 7.0,
    actualDepthIn: 9.0,
    stockLengthFt: 8.5,
    weightPerTimberLbs: 155,
    pricePerTimberUsd: 34.0,
  },
];

export interface TimberWallInput {
  wallLengthFt: number;
  exposedHeightFt: number;
  profileId: TimberProfileId;
  stockLengthFt: number;
  deadmanSpacingFt: number;
  wastePercent: number;
  surcharge?: SurchargeType;
  baseDepthIn?: number;
  drainageWidthIn?: number;
}

export interface DeadmanStockSolution {
  deadmanUnitsCount: number;
  armLengthFt: number;
  cleatLengthFt: number;
  effectiveStockLengthFt: number;
  stockSteppedUp: boolean;
  sticksNeeded: number;
  armsPerPrimaryStick: number;
  cleatsPerPrimaryStick: number;
  primaryArmSticks: number;
  remainderArmSticks: number;
  extraCleatSticks: number;
  cleatsPerExtraStick: number;
  cutPlanSummary: string;
}

export function solveTimberDeadmanStock(
  deadmanUnitsCount: number,
  armLengthFt: number,
  requestedStockLengthFt: number,
  cleatLengthFt = 2.5
): DeadmanStockSolution {
  const n = Math.max(0, Math.floor(deadmanUnitsCount));
  const armLen = Number(Math.max(2, armLengthFt).toFixed(2));
  const cleatLen = Number(Math.max(1.5, cleatLengthFt).toFixed(2));
  const reqStock = Number(Math.max(4, requestedStockLengthFt).toFixed(2));

  if (n === 0) {
    return {
      deadmanUnitsCount: 0,
      armLengthFt: armLen,
      cleatLengthFt: cleatLen,
      effectiveStockLengthFt: reqStock,
      stockSteppedUp: false,
      sticksNeeded: 0,
      armsPerPrimaryStick: 0,
      cleatsPerPrimaryStick: 0,
      primaryArmSticks: 0,
      remainderArmSticks: 0,
      extraCleatSticks: 0,
      cleatsPerExtraStick: 0,
      cutPlanSummary: "0 deadmen required (< 20 in exposed flat wall)",
    };
  }

  const standardLengths = [8, 8.5, 10, 12, 16];
  const minSinglePiece = Math.max(armLen, cleatLen);
  let effStock = reqStock;
  let stockSteppedUp = false;

  if (minSinglePiece > reqStock + 1e-6) {
    stockSteppedUp = true;
    const match = standardLengths.find((s) => s + 1e-6 >= minSinglePiece);
    effStock = match ?? Math.ceil(minSinglePiece);
  }

  const maxArmsPerStick = Math.max(1, Math.floor((effStock + 1e-6) / armLen));
  const maxCleatsPerStick = Math.max(
    1,
    Math.floor((effStock + 1e-6) / cleatLen)
  );

  let best: {
    sticksNeeded: number;
    armsPerPrimaryStick: number;
    cleatsPerPrimaryStick: number;
    primaryArmSticks: number;
    remArms: number;
    cleatsOnRemStick: number;
    extraCleatSticks: number;
  } | null = null;

  for (let aPerStick = 1; aPerStick <= maxArmsPerStick; aPerStick++) {
    const primaryArmSticks = Math.floor(n / aPerStick);
    const remAfterArms = Math.max(0, effStock - aPerStick * armLen);
    const cleatsPerPrimaryStick = Math.floor(
      (remAfterArms + 1e-6) / cleatLen
    );

    const remArms = n - primaryArmSticks * aPerStick;
    const remainderArmSticks = remArms > 0 ? 1 : 0;
    const remOnPartial =
      remArms > 0 ? Math.max(0, effStock - remArms * armLen) : 0;
    const cleatsOnRemStick =
      remArms > 0 ? Math.floor((remOnPartial + 1e-6) / cleatLen) : 0;

    const cleatsFromArmSticks =
      primaryArmSticks * cleatsPerPrimaryStick + cleatsOnRemStick;
    const remCleatsNeeded = Math.max(0, n - cleatsFromArmSticks);
    const extraCleatSticks =
      remCleatsNeeded > 0 ? Math.ceil(remCleatsNeeded / maxCleatsPerStick) : 0;

    const sticksNeeded =
      primaryArmSticks + remainderArmSticks + extraCleatSticks;

    if (
      !best ||
      sticksNeeded < best.sticksNeeded ||
      (sticksNeeded === best.sticksNeeded && extraCleatSticks === 0)
    ) {
      best = {
        sticksNeeded,
        armsPerPrimaryStick: aPerStick,
        cleatsPerPrimaryStick,
        primaryArmSticks,
        remArms,
        cleatsOnRemStick,
        extraCleatSticks,
      };
    }
  }

  const chosen = best!;
  const stepNote = stockSteppedUp
    ? ` [stepped up from ${reqStock} ft stock since ${armLen.toFixed(2)} ft arm > ${reqStock} ft]`
    : "";

  let cutPlanSummary: string;
  if (
    chosen.armsPerPrimaryStick === 1 &&
    chosen.cleatsPerPrimaryStick >= 1 &&
    chosen.extraCleatSticks === 0 &&
    chosen.remArms === 0
  ) {
    const offcut = Math.max(0, effStock - armLen - cleatLen);
    cutPlanSummary = `${chosen.sticksNeeded} x ${effStock} ft sticks: cut (1) ${armLen.toFixed(2)} ft arm + (1) ${cleatLen.toFixed(2)} ft T-cleat per stick (${offcut.toFixed(2)} ft offcut)${stepNote}`;
  } else {
    const parts: string[] = [];
    if (chosen.primaryArmSticks > 0) {
      const cleatAdd =
        chosen.cleatsPerPrimaryStick > 0
          ? ` + (${Math.min(chosen.cleatsPerPrimaryStick, 1)}) ${cleatLen.toFixed(2)} ft T-cleat`
          : "";
      parts.push(
        `${chosen.primaryArmSticks} sticks -> (${chosen.armsPerPrimaryStick}) ${armLen.toFixed(2)} ft arm${chosen.armsPerPrimaryStick > 1 ? "s" : ""}${cleatAdd}`
      );
    }
    if (chosen.remArms > 0) {
      const remCleatAdd =
        chosen.cleatsOnRemStick > 0
          ? ` + (${chosen.cleatsOnRemStick}) ${cleatLen.toFixed(2)} ft T-cleat`
          : "";
      parts.push(
        `1 stick -> (${chosen.remArms}) ${armLen.toFixed(2)} ft arm${remCleatAdd}`
      );
    }
    if (chosen.extraCleatSticks > 0) {
      parts.push(
        `${chosen.extraCleatSticks} stick${chosen.extraCleatSticks > 1 ? "s" : ""} -> up to (${maxCleatsPerStick}) ${cleatLen.toFixed(2)} ft T-cleats each`
      );
    }
    cutPlanSummary = `${chosen.sticksNeeded} x ${effStock} ft sticks (${parts.join("; ")})${stepNote}`;
  }

  return {
    deadmanUnitsCount: n,
    armLengthFt: armLen,
    cleatLengthFt: cleatLen,
    effectiveStockLengthFt: effStock,
    stockSteppedUp,
    sticksNeeded: chosen.sticksNeeded,
    armsPerPrimaryStick: chosen.armsPerPrimaryStick,
    cleatsPerPrimaryStick: chosen.cleatsPerPrimaryStick,
    primaryArmSticks: chosen.primaryArmSticks,
    remainderArmSticks: chosen.remArms > 0 ? 1 : 0,
    extraCleatSticks: chosen.extraCleatSticks,
    cleatsPerExtraStick: maxCleatsPerStick,
    cutPlanSummary,
  };
}

export interface TimberWallResult {
  exposedCourses: number;
  buriedCourses: number;
  totalCourses: number;
  minRequiredEmbedIn: number;
  buriedDepthIn: number;
  actualExposedHeightIn: number;
  totalStructuralHeightIn: number;
  faceTimbersRaw: number;
  deadmanUnitsCount: number;
  deadmanArmLengthFt: number;
  deadmanCleatLengthFt: number;
  deadmanStockLengthFt: number;
  deadmanStockSteppedUp: boolean;
  deadmanCutPlan: string;
  deadmanTimbersCount: number;
  totalTimbersToBuy: number;
  rebarBasePins36In: number;
  galvanizedSpikes12In: number;
  spikeLengthRecommendationIn: number;
  trenchWidthIn: number;
  baseDepthIn: number;
  drainageWidthIn: number;
  baseGravelCuYd: number;
  baseGravelTons: number;
  drainStoneCuYd: number;
  drainStoneTons: number;
  daylightOutletsCount: number;
  drainPipeLinearFt: number;
  filterFabricSqFt: number;
  totalTimberWeightLbs: number;
  estimatedMaterialUsd: number;
  requiresEngineeringCode: boolean;
}

export function calculateTimberRetainingWall(
  input: TimberWallInput
): TimberWallResult {
  const profile =
    TIMBER_PROFILES.find((p) => p.id === input.profileId) || TIMBER_PROFILES[0];
  const lenFt = Math.max(4, input.wallLengthFt);
  const exposedTargetIn = Math.max(5.5, input.exposedHeightFt * 12);
  const stockLen = Math.max(4, input.stockLengthFt || profile.stockLengthFt);
  const wasteMult = 1 + Math.max(0, input.wastePercent) / 100;
  const surcharge = input.surcharge || "none";
  const baseDepthIn = Math.max(4, input.baseDepthIn ?? 6);
  const drainageWidthIn = Math.max(8, input.drainageWidthIn ?? 12);

  const exposedCourses = Math.max(
    1,
    Math.ceil(exposedTargetIn / profile.actualHeightIn)
  );
  const minRequiredEmbedIn = Number(Math.max(6, exposedTargetIn / 10).toFixed(2));
  const buriedCourses = Math.max(
    1,
    Math.ceil(minRequiredEmbedIn / profile.actualHeightIn)
  );
  const buriedDepthIn = Number(
    (buriedCourses * profile.actualHeightIn).toFixed(2)
  );
  const totalCourses = exposedCourses + buriedCourses;

  const actualExposedHeightIn = Number(
    (exposedCourses * profile.actualHeightIn).toFixed(2)
  );
  const totalStructuralHeightIn = Number(
    (totalCourses * profile.actualHeightIn).toFixed(2)
  );
  const totalHeightFt = totalStructuralHeightIn / 12;

  const timbersPerCourse = lenFt / stockLen;
  const faceTimbersRaw = Math.ceil(timbersPerCourse * totalCourses);

  const deadmanCourses =
    actualExposedHeightIn >= 20 || surcharge !== "none"
      ? Math.max(1, Math.floor((totalCourses - 1) / 2))
      : 0;
  const spacingFt = Math.max(3, input.deadmanSpacingFt);
  const anchorsPerDeadmanCourse =
    deadmanCourses > 0 ? Math.floor(lenFt / spacingFt) + 1 : 0;
  const deadmanUnitsCount = deadmanCourses * anchorsPerDeadmanCourse;

  const deadmanArmLengthFt = Number(Math.max(4, totalHeightFt).toFixed(2));
  const deadmanCleatLengthFt = 2.5;
  const stockSol = solveTimberDeadmanStock(
    deadmanUnitsCount,
    deadmanArmLengthFt,
    stockLen,
    deadmanCleatLengthFt
  );
  const deadmanTimbersCount = stockSol.sticksNeeded;

  const totalTimbersToBuy = Math.ceil(
    (faceTimbersRaw + deadmanTimbersCount) * wasteMult
  );

  const rebarBasePins36In = Math.ceil(lenFt / 4) + 1;

  const upperCourses = Math.max(0, totalCourses - 1);
  const faceSpikes = upperCourses * (Math.ceil(lenFt / 3) + 1);
  const deadmanSpikes = deadmanUnitsCount * 4;
  const galvanizedSpikes12In = Math.ceil((faceSpikes + deadmanSpikes) * 1.08);
  const spikeLengthRecommendationIn = profile.actualHeightIn >= 6.5 ? 12 : 10;

  // Reconciled Gravel Pad (trenchWidth = timberDepth + 12") + 12" Clean #57 Drainage Zone
  const trenchWidthIn = Number((profile.actualDepthIn + 12).toFixed(2));
  const baseCuFt =
    lenFt * (trenchWidthIn / 12) * (baseDepthIn / 12) * 1.15;
  const baseGravelCuYd = Number((baseCuFt / 27).toFixed(2));
  const baseGravelTons = Number((baseGravelCuYd * 1.4).toFixed(2));

  const drainCuFt =
    lenFt *
    (drainageWidthIn / 12) *
    Math.max(0.5, totalHeightFt - 2 / 12) *
    1.15;
  const drainStoneCuYd = Number((drainCuFt / 27).toFixed(2));
  const drainStoneTons = Number((drainStoneCuYd * 1.35).toFixed(2));

  const daylightOutletsCount = Math.max(1, Math.ceil(lenFt / 40));
  const drainPipeLinearFt = Math.ceil(lenFt + daylightOutletsCount * 8);
  const filterFabricSqFt = Math.ceil(
    lenFt * (trenchWidthIn / 12 + totalHeightFt * 1.6 + 2) * 1.1
  );

  const faceScale = stockLen / profile.stockLengthFt;
  const deadmanScale = stockSol.effectiveStockLengthFt / profile.stockLengthFt;
  const faceTimbersWithWaste = Math.ceil(faceTimbersRaw * wasteMult);
  const deadmanTimbersWithWaste = Math.max(
    deadmanTimbersCount,
    totalTimbersToBuy - faceTimbersWithWaste
  );
  const totalTimberWeightLbs = Math.round(
    faceTimbersWithWaste * profile.weightPerTimberLbs * faceScale +
      deadmanTimbersWithWaste * profile.weightPerTimberLbs * deadmanScale
  );

  const timberCost =
    faceTimbersWithWaste * profile.pricePerTimberUsd * faceScale +
    deadmanTimbersWithWaste * profile.pricePerTimberUsd * deadmanScale;
  const hardwareCost =
    rebarBasePins36In * 5.2 +
    galvanizedSpikes12In * 1.15 +
    Math.ceil(drainPipeLinearFt / 10) * 14 +
    filterFabricSqFt * 0.28;
  const stoneCost = (baseGravelTons + drainStoneTons) * 58 + 115;
  const estimatedMaterialUsd = Math.round(timberCost + hardwareCost + stoneCost);

  return {
    exposedCourses,
    buriedCourses,
    totalCourses,
    minRequiredEmbedIn,
    buriedDepthIn,
    actualExposedHeightIn,
    totalStructuralHeightIn,
    faceTimbersRaw,
    deadmanUnitsCount,
    deadmanArmLengthFt,
    deadmanCleatLengthFt,
    deadmanStockLengthFt: stockSol.effectiveStockLengthFt,
    deadmanStockSteppedUp: stockSol.stockSteppedUp,
    deadmanCutPlan: stockSol.cutPlanSummary,
    deadmanTimbersCount,
    totalTimbersToBuy,
    rebarBasePins36In,
    galvanizedSpikes12In,
    spikeLengthRecommendationIn,
    trenchWidthIn,
    baseDepthIn,
    drainageWidthIn,
    baseGravelCuYd,
    baseGravelTons,
    drainStoneCuYd,
    drainStoneTons,
    daylightOutletsCount,
    drainPipeLinearFt,
    filterFabricSqFt,
    totalTimberWeightLbs,
    estimatedMaterialUsd,
    requiresEngineeringCode:
      totalStructuralHeightIn > 48.001 || surcharge !== "none",
  };
}

// ============================================================================
// 4. CMU Concrete Block Core Fill & Mortar Calculator
// ============================================================================

export type CmuSizeId = "6in" | "8in" | "10in" | "12in";
export type GroutScheduleId = "solid" | "16oc" | "24oc" | "32oc" | "48oc";

export interface CmuSizeSpec {
  id: CmuSizeId;
  label: string;
  nominalWidthIn: number;
  coreVolumeCuFtPerBlock: number;
  blockWeightLbs: number;
}

export const CMU_SPECS: CmuSizeSpec[] = [
  {
    id: "6in",
    label: '6" × 8" × 16" Hollow CMU (0.16 cu ft core/block)',
    nominalWidthIn: 6,
    coreVolumeCuFtPerBlock: 0.16,
    blockWeightLbs: 28,
  },
  {
    id: "8in",
    label: '8" × 8" × 16" Standard CMU (0.235 cu ft core/block)',
    nominalWidthIn: 8,
    coreVolumeCuFtPerBlock: 0.235,
    blockWeightLbs: 36,
  },
  {
    id: "10in",
    label: '10" × 8" × 16" Heavy CMU (0.32 cu ft core/block)',
    nominalWidthIn: 10,
    coreVolumeCuFtPerBlock: 0.32,
    blockWeightLbs: 43,
  },
  {
    id: "12in",
    label: '12" × 8" × 16" Foundation/Retaining CMU (0.41 cu ft core/block)',
    nominalWidthIn: 12,
    coreVolumeCuFtPerBlock: 0.41,
    blockWeightLbs: 50,
  },
];

export interface CmuFillInput {
  wallLengthFt: number;
  wallHeightFt: number;
  cmuSize: CmuSizeId;
  groutSchedule: GroutScheduleId;
  bondBeamCourses: number;
  wastePercent: number;
}

export interface CmuFillResult {
  courses: number;
  blocksPerCourse: number;
  totalBlocks: number;
  groutedRatioPct: number;
  groutVolumeCuFt: number;
  groutVolumeCuYd: number;
  bags80LbGrout: number;
  bags60LbGrout: number;
  mortarBags80LbTypeS: number;
  verticalRebarCells: number;
  rebarSticks20Ft: number;
  totalMasonryWeightLbs: number;
}

export function calculateCmuBlockFill(input: CmuFillInput): CmuFillResult {
  const spec = CMU_SPECS.find((s) => s.id === input.cmuSize) || CMU_SPECS[1];
  const lenFt = Math.max(2, input.wallLengthFt);
  const hFt = Math.max(1.33, input.wallHeightFt);
  const wasteMult = 1 + Math.max(0, input.wastePercent) / 100;

  const courses = Math.max(1, Math.ceil((hFt * 12) / 8));
  const blocksPerCourse = Math.max(1, Math.ceil((lenFt * 12) / 16));
  const rawBlocks = courses * blocksPerCourse;
  const totalBlocks = Math.ceil(rawBlocks * 1.05);

  const totalCellsPerCourse = blocksPerCourse * 2;
  let verticalRebarCells = totalCellsPerCourse;
  let verticalCellRatio = 1.0;

  if (input.groutSchedule !== "solid") {
    const spacingIn =
      input.groutSchedule === "16oc"
        ? 16
        : input.groutSchedule === "24oc"
        ? 24
        : input.groutSchedule === "32oc"
        ? 32
        : 48;
    verticalRebarCells = Math.floor((lenFt * 12) / spacingIn) + 1;
    verticalCellRatio = Math.min(1, verticalRebarCells / totalCellsPerCourse);
  }

  const bondCourses = Math.min(courses, Math.max(0, input.bondBeamCourses));
  const regularCourses = Math.max(0, courses - bondCourses);

  const effectiveGroutedBlockEquiv =
    bondCourses * blocksPerCourse +
    regularCourses * blocksPerCourse * verticalCellRatio;

  const groutedRatioPct = Number(
    ((effectiveGroutedBlockEquiv / rawBlocks) * 100).toFixed(1)
  );

  const groutVolumeCuFt =
    effectiveGroutedBlockEquiv * spec.coreVolumeCuFtPerBlock * wasteMult;
  const groutVolumeCuYd = groutVolumeCuFt / 27;

  const bags80LbGrout = Math.ceil(groutVolumeCuFt / 0.6);
  const bags60LbGrout = Math.ceil(groutVolumeCuFt / 0.45);

  const mortarBags80LbTypeS = Math.max(
    1,
    Math.ceil((totalBlocks / 100) * 3.25)
  );

  const vertRebarLinearFt = verticalRebarCells * (hFt + 2.0);
  const horizRebarLinearFt = bondCourses * 2 * lenFt * 1.1;
  const rebarSticks20Ft = Math.max(
    1,
    Math.ceil((vertRebarLinearFt + horizRebarLinearFt) / 20)
  );

  const totalMasonryWeightLbs = Math.round(
    totalBlocks * spec.blockWeightLbs +
      groutVolumeCuFt * 145 +
      mortarBags80LbTypeS * 80
  );

  return {
    courses,
    blocksPerCourse,
    totalBlocks,
    groutedRatioPct,
    groutVolumeCuFt: Number(groutVolumeCuFt.toFixed(1)),
    groutVolumeCuYd: Number(groutVolumeCuYd.toFixed(2)),
    bags80LbGrout,
    bags60LbGrout,
    mortarBags80LbTypeS,
    verticalRebarCells,
    rebarSticks20Ft,
    totalMasonryWeightLbs,
  };
}

/** Build a complete RetainingWallInput from a standard BlockPresetId with optional overrides. */
export function createRetainingWallInput(
  presetId: BlockPresetId,
  overrides: Partial<RetainingWallInput> = {}
): RetainingWallInput {
  const preset =
    BLOCK_PRESETS.find((p) => p.id === presetId) ?? BLOCK_PRESETS[0];
  return {
    wallLengthFt: 24,
    exposedHeightFt: 3,
    blockHeightIn: preset.heightIn,
    blockLengthIn: preset.lengthIn,
    blockDepthIn: preset.depthIn,
    blockWeightLbs: preset.weightLbs,
    blocksPerPallet: preset.perPallet,
    hollowCoreCuFt: preset.hollowCoreCuFt,
    setbackDeg: preset.setbackDeg,
    setbackPerCourseIn: preset.setbackIn,
    unitPriceUsd: preset.unitPriceUsd,
    includeCapCourse: true,
    capIncludedInTarget: false,
    capHeightIn: preset.capHeightIn,
    capLengthIn: preset.capLengthIn,
    capWeightLbs: preset.capWeightLbs,
    capPriceUsd: preset.capPriceUsd,
    baseDepthIn: 6,
    drainageWidthIn: 12,
    wastePercent: 10,
    surcharge: "none",
    shapeMode: "straight",
    curveOrientation: "convex",
    ...overrides,
  };
}


// ============================================================================
// 5. Running-Bond Cinder Block (CMU) Wall Calculator (Half-Blocks & Lintels)
// ============================================================================

export type CinderBlockSizeId = "8x8x16" | "6x8x16" | "12x8x16" | "4x8x16";

export interface CinderBlockSizeSpec {
  id: CinderBlockSizeId;
  label: string;
  shortName: string;
  nominalWidthIn: number;
  nominalHeightIn: number;
  nominalLengthIn: number;
  actualDimensionsLabel: string;
  actualWidthIn: number;
  actualHeightIn: number;
  actualLengthIn: number;
  blocksPerSqFt: number;
  weightLbs: number;
  blocksPerPallet: number;
  /** Raw 80-lb Type S mortar bags per 100 blocks (3/8" face-shell bedding, before +10% board waste) */
  rawMortarBagsPer100: number;
  /** Single-block hollow cell core volume (cu ft) for downstream grouting handoff */
  coreVolumeCuFtPerBlock: number;
  unitPriceEstimateUsd: number;
}

export const CINDER_BLOCK_SPECS: CinderBlockSizeSpec[] = [
  {
    id: "8x8x16",
    label: '8" × 8" × 16" Standard CMU (7-5/8" × 7-5/8" × 15-5/8" Actual)',
    shortName: '8"×8"×16" Standard CMU',
    nominalWidthIn: 8,
    nominalHeightIn: 8,
    nominalLengthIn: 16,
    actualDimensionsLabel: '7-5/8" × 7-5/8" × 15-5/8"',
    actualWidthIn: 7.625,
    actualHeightIn: 7.625,
    actualLengthIn: 15.625,
    blocksPerSqFt: 1.125,
    weightLbs: 36,
    blocksPerPallet: 108,
    rawMortarBagsPer100: 3.1, // 3.10 * 1.10 (+10% mortar waste) = 3.41 bags / 100 blocks
    coreVolumeCuFtPerBlock: 0.235,
    unitPriceEstimateUsd: 2.45,
  },
  {
    id: "6x8x16",
    label: '6" × 8" × 16" Partition / Garden Wall CMU (5-5/8" Actual Width)',
    shortName: '6"×8"×16" Garden CMU',
    nominalWidthIn: 6,
    nominalHeightIn: 8,
    nominalLengthIn: 16,
    actualDimensionsLabel: '5-5/8" × 7-5/8" × 15-5/8"',
    actualWidthIn: 5.625,
    actualHeightIn: 7.625,
    actualLengthIn: 15.625,
    blocksPerSqFt: 1.125,
    weightLbs: 28,
    blocksPerPallet: 120,
    rawMortarBagsPer100: 2.95, // * 1.10 = 3.25 bags / 100 blocks
    coreVolumeCuFtPerBlock: 0.16,
    unitPriceEstimateUsd: 2.15,
  },
  {
    id: "12x8x16",
    label: '12" × 8" × 16" Heavy Foundation / Basement CMU (11-5/8" Actual Width)',
    shortName: '12"×8"×16" Foundation CMU',
    nominalWidthIn: 12,
    nominalHeightIn: 8,
    nominalLengthIn: 16,
    actualDimensionsLabel: '11-5/8" × 7-5/8" × 15-5/8"',
    actualWidthIn: 11.625,
    actualHeightIn: 7.625,
    actualLengthIn: 15.625,
    blocksPerSqFt: 1.125,
    weightLbs: 50,
    blocksPerPallet: 72,
    rawMortarBagsPer100: 3.6, // * 1.10 = 3.96 bags / 100 blocks
    coreVolumeCuFtPerBlock: 0.41,
    unitPriceEstimateUsd: 3.65,
  },
  {
    id: "4x8x16",
    label: '4" × 8" × 16" Veneer / Non-Load-Bearing CMU (3-5/8" Actual Width)',
    shortName: '4"×8"×16" Veneer CMU',
    nominalWidthIn: 4,
    nominalHeightIn: 8,
    nominalLengthIn: 16,
    actualDimensionsLabel: '3-5/8" × 7-5/8" × 15-5/8"',
    actualWidthIn: 3.625,
    actualHeightIn: 7.625,
    actualLengthIn: 15.625,
    blocksPerSqFt: 1.125,
    weightLbs: 22,
    blocksPerPallet: 144,
    rawMortarBagsPer100: 2.65, // * 1.10 = 2.92 bags / 100 blocks
    coreVolumeCuFtPerBlock: 0.08,
    unitPriceEstimateUsd: 1.85,
  },
];

export interface LintelScheduleItem {
  kind: "Door" | "Window";
  count: number;
  clearWidthIn: number;
  clearHeightIn: number;
  /** Clear opening width + 16" (minimum 8" masonry bearing each jamb) */
  minLintelLengthIn: number;
  minLintelLengthFt: number;
}

export interface CinderBlockWallInput {
  blockSizeId: CinderBlockSizeId;
  wallLengthFt: number;
  wallHeightFt: number;
  cornersAndEnds: number;
  doorCount: number;
  doorWidthFt: number;
  doorHeightFt: number;
  windowCount: number;
  windowWidthFt: number;
  windowHeightFt: number;
  bondBeamCourses: number;
  wastePercent: 5 | 10 | number;
}

export interface CinderBlockWallResult {
  spec: CinderBlockSizeSpec;
  courses: number;
  blocksPerCourseFullRun: number;
  targetHeightIn: number;
  modularHeightIn: number;
  modularHeightFt: number;
  isModularHeight: boolean;
  grossWallSqFt: number;
  openingDeductionSqFt: number;
  openingClamped: boolean;
  netWallSqFt: number;
  netFullModuleEquivalents: number;
  stretcherBlocks: number;
  halfCornerBlocks: number;
  bondBeamUBlocks: number;
  totalBlocks: number;
  fullBlockEquivalentsWithWaste: number;
  exactPallets: number;
  palletsNeeded: number;
  mortarBags80LbTypeS: number;
  mortarRatePer100WithWaste: number;
  ladderWireCourses: number;
  ladderWireLinearFt: number;
  ladderWireStrips10Ft: number;
  lintels: LintelScheduleItem[];
  totalLintelCount: number;
  dryMasonryWeightLbs: number;
  dryMasonryWeightTons: number;
  solidCoreGroutPreviewCuYd: number;
  estimatedBlockAndMortarUsd: number;
}

export function calculateCinderBlockWall(
  input: CinderBlockWallInput
): CinderBlockWallResult {
  const spec =
    CINDER_BLOCK_SPECS.find((s) => s.id === input.blockSizeId) ||
    CINDER_BLOCK_SPECS[0];

  const lenFt = Math.max(2, input.wallLengthFt);
  const rawHeightFt = Math.max(0.67, input.wallHeightFt);
  const targetHeightIn = rawHeightFt * 12;

  // 8" nominal vertical course module (7-5/8" CMU + 3/8" bed joint)
  const nearestCourses = Math.round(targetHeightIn / 8);
  const isNearExactMultiple =
    nearestCourses >= 1 && Math.abs(targetHeightIn - nearestCourses * 8) <= 0.28;
  const courses = isNearExactMultiple
    ? nearestCourses
    : Math.max(1, Math.ceil(targetHeightIn / 8 - 1e-6));

  const modularHeightIn = courses * 8;
  const modularHeightFt = Number((modularHeightIn / 12).toFixed(2));
  const isModularHeight = Math.abs(targetHeightIn - modularHeightIn) <= 0.28;

  // 16" nominal horizontal stretcher module (15-5/8" CMU + 3/8" head joint)
  const blocksPerCourseFullRun = Math.max(1, Math.ceil((lenFt * 12) / 16 - 1e-6));

  const grossWallSqFt = Number((lenFt * (modularHeightIn / 12)).toFixed(1));

  // Door & window opening deductions + 8" minimum bearing lintel beams
  const dCount = Math.max(0, Math.floor(input.doorCount));
  const dWidthFt = Math.max(1, input.doorWidthFt);
  const dHeightFt = Math.min(modularHeightIn / 12, Math.max(2, input.doorHeightFt));

  const wCount = Math.max(0, Math.floor(input.windowCount));
  const wWidthFt = Math.max(1, input.windowWidthFt);
  const wHeightFt = Math.min(
    Math.max(0.67, modularHeightIn / 12 - 0.67),
    Math.max(1, input.windowHeightFt)
  );

  const rawDeductionSqFt =
    dCount * dWidthFt * dHeightFt + wCount * wWidthFt * wHeightFt;
  const maxAllowedDeduction = grossWallSqFt * 0.82;
  const openingClamped = rawDeductionSqFt > maxAllowedDeduction;
  const openingDeductionSqFt = Number(
    Math.min(rawDeductionSqFt, maxAllowedDeduction).toFixed(1)
  );

  const netWallSqFt = Number(
    Math.max(4, grossWallSqFt - openingDeductionSqFt).toFixed(1)
  );

  // 1.125 nominal 8"x16" block modules per square foot (144 / 128 = 1.125)
  const netFullModuleEquivalents = Math.max(
    1,
    Math.ceil(netWallSqFt * spec.blocksPerSqFt - 1e-6)
  );

  // Bond-beam U-block courses (continuous horizontal channels)
  const clampedBondCourses = Math.min(
    courses,
    Math.max(0, Math.floor(input.bondBeamCourses))
  );
  const rawBondBeamUBlocks = Math.min(
    netFullModuleEquivalents,
    clampedBondCourses * blocksPerCourseFullRun
  );

  // Running-bond half-blocks (8"x8"x8") on alternating courses at wall ends/corners + opening jambs
  const regularCourses = Math.max(0, courses - clampedBondCourses);
  const alternatingCourses = Math.ceil(regularCourses / 2);
  const cornersEnds = Math.max(0, Math.floor(input.cornersAndEnds));
  const endHalfBlocksRaw = cornersEnds * alternatingCourses;

  const doorCoursesHigh = Math.ceil((dHeightFt * 12) / 8);
  const windowCoursesHigh = Math.ceil((wHeightFt * 12) / 8);
  const jambHalfBlocksRaw =
    dCount * 2 * Math.ceil(doorCoursesHigh / 2) +
    wCount * 2 * Math.ceil(windowCoursesHigh / 2);

  const maxHalfBlockCapacity = Math.max(
    0,
    (netFullModuleEquivalents - rawBondBeamUBlocks) * 2
  );
  const rawHalfBlocks = Math.min(
    maxHalfBlockCapacity,
    endHalfBlocksRaw + jambHalfBlocksRaw
  );

  // Every two 8x8x8 half-blocks replace one 8x8x16 full stretcher in wall face area
  const rawStretchers = Math.max(
    0,
    netFullModuleEquivalents - rawBondBeamUBlocks - Math.floor(rawHalfBlocks / 2)
  );

  const wasteMult = 1 + Math.max(0, input.wastePercent) / 100;
  const stretcherBlocks =
    rawStretchers > 0 ? Math.ceil(rawStretchers * wasteMult) : 0;
  const halfCornerBlocks =
    rawHalfBlocks > 0 ? Math.ceil(rawHalfBlocks * wasteMult) : 0;
  const bondBeamUBlocks =
    rawBondBeamUBlocks > 0 ? Math.ceil(rawBondBeamUBlocks * wasteMult) : 0;

  const totalBlocks = stretcherBlocks + halfCornerBlocks + bondBeamUBlocks;
  const fullBlockEquivalentsWithWaste =
    stretcherBlocks + bondBeamUBlocks + Math.ceil(halfCornerBlocks * 0.5);

  const exactPallets = Number(
    (fullBlockEquivalentsWithWaste / spec.blocksPerPallet).toFixed(2)
  );
  const palletsNeeded = Math.max(
    1,
    Math.ceil(fullBlockEquivalentsWithWaste / spec.blocksPerPallet)
  );

  // 80-lb Premixed Type S Mortar Bags: 3/8" face-shell bedding + 10% mortar mixing/board waste
  const mortarRatePer100WithWaste = Number(
    (spec.rawMortarBagsPer100 * 1.1).toFixed(2)
  );
  const mortarBags80LbTypeS = Math.max(
    1,
    Math.ceil(
      (fullBlockEquivalentsWithWaste / 100) * mortarRatePer100WithWaste
    )
  );

  // Horizontal 9-gauge galvanized ladder joint wire: every 2 courses (16" O.C. per TMS 402), 10-ft strips + 6" lap
  const ladderWireCourses = Math.max(1, Math.floor(courses / 2));
  const netLenRatio = grossWallSqFt > 0 ? netWallSqFt / grossWallSqFt : 1;
  const ladderWireLinearFt = Math.ceil(
    ladderWireCourses * lenFt * Math.max(0.55, netLenRatio) * 1.06
  );
  const ladderWireStrips10Ft = Math.max(1, Math.ceil(ladderWireLinearFt / 10));

  // Lintel beams: clear opening width + 16" (8" minimum end bearing each side)
  const lintels: LintelScheduleItem[] = [];
  if (dCount > 0) {
    const clearWIn = Math.round(dWidthFt * 12);
    const clearHIn = Math.round(dHeightFt * 12);
    const lintelIn = clearWIn + 16;
    lintels.push({
      kind: "Door",
      count: dCount,
      clearWidthIn: clearWIn,
      clearHeightIn: clearHIn,
      minLintelLengthIn: lintelIn,
      minLintelLengthFt: Number((lintelIn / 12).toFixed(2)),
    });
  }
  if (wCount > 0) {
    const clearWIn = Math.round(wWidthFt * 12);
    const clearHIn = Math.round(wHeightFt * 12);
    const lintelIn = clearWIn + 16;
    lintels.push({
      kind: "Window",
      count: wCount,
      clearWidthIn: clearWIn,
      clearHeightIn: clearHIn,
      minLintelLengthIn: lintelIn,
      minLintelLengthFt: Number((lintelIn / 12).toFixed(2)),
    });
  }
  const totalLintelCount = dCount + wCount;

  // Dry masonry weight (blocks + cured Type S mortar @ ~70 lbs dry solids per 80-lb bag)
  const dryMasonryWeightLbs = Math.round(
    fullBlockEquivalentsWithWaste * spec.weightLbs + mortarBags80LbTypeS * 70
  );
  const dryMasonryWeightTons = Number((dryMasonryWeightLbs / 2000).toFixed(2));

  const solidCoreGroutPreviewCuYd = Number(
    (
      (netFullModuleEquivalents * spec.coreVolumeCuFtPerBlock * 1.08) /
      27
    ).toFixed(2)
  );

  const estimatedBlockAndMortarUsd = Math.round(
    stretcherBlocks * spec.unitPriceEstimateUsd +
      halfCornerBlocks * (spec.unitPriceEstimateUsd * 0.78) +
      bondBeamUBlocks * (spec.unitPriceEstimateUsd * 1.32) +
      mortarBags80LbTypeS * 9.75 +
      ladderWireStrips10Ft * 4.85
  );

  return {
    spec,
    courses,
    blocksPerCourseFullRun,
    targetHeightIn: Number(targetHeightIn.toFixed(1)),
    modularHeightIn,
    modularHeightFt,
    isModularHeight,
    grossWallSqFt,
    openingDeductionSqFt,
    openingClamped,
    netWallSqFt,
    netFullModuleEquivalents,
    stretcherBlocks,
    halfCornerBlocks,
    bondBeamUBlocks,
    totalBlocks,
    fullBlockEquivalentsWithWaste,
    exactPallets,
    palletsNeeded,
    mortarBags80LbTypeS,
    mortarRatePer100WithWaste,
    ladderWireCourses,
    ladderWireLinearFt,
    ladderWireStrips10Ft,
    lintels,
    totalLintelCount,
    dryMasonryWeightLbs,
    dryMasonryWeightTons,
    solidCoreGroutPreviewCuYd,
    estimatedBlockAndMortarUsd,
  };
}
