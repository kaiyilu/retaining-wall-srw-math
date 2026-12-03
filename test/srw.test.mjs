import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import {
  BLOCK_PRESETS,
  CU_YD_TO_CU_M,
  US_TON_TO_METRIC_TONNE,
  calculateCinderBlockWall,
  calculateCmuBlockFill,
  calculateRetainingWallGravel,
  calculateSegmentalRetainingWall,
  calculateTimberRetainingWall,
  createRetainingWallInput,
  cubicYardsToCubicMeters,
  cubicYardsToUsTons,
  estimateRunningBondHalfBlocks,
  formatMassTons,
  formatVolYd3,
  metricTonnesToUsTons,
  solveTimberDeadmanStock,
  usTonsToMetricTonnes,
} from "../src/index.ts";

let passed = 0;

async function test(name, fn) {
  await fn();
  passed += 1;
  console.log(`PASS: ${name}`);
}

function assertParity4(actual, expected, label) {
  assert.ok(
    Math.abs(actual - expected) <= 1e-4,
    `${label}: expected ${expected} (+/- 1e-4), got ${actual}`
  );
}

// Five realistic SRW scenarios matching GradeWall Studio production defaults
const SCENARIOS = [
  {
    id: "S1_straight_24x3",
    label: "24 ft × 3 ft straight standard SRW wall (Versa-Lok 6×16)",
    input: createRetainingWallInput("versalok-6x16", {
      wallLengthFt: 24,
      exposedHeightFt: 3,
      shapeMode: "straight",
      capIncludedInTarget: true,
    }),
    expected: {
      exposedCourses: 5,
      buriedCourses: 1,
      totalCourses: 6,
      minRequiredEmbedIn: 6,
      buriedDepthIn: 6,
      actualExposedHeightIn: 33.5,
      totalStructuralHeightIn: 39.5,
      totalFootingToTopIn: 45.5,
      faceAreaSqFt: 79,
      blocksPerCourse: 18,
      rawBlocks: 108,
      totalBlocks: 119,
      palletsNeeded: 5,
      exactPallets: 4.96,
      topCapArcLengthFt: 24,
      capCount: 20,
      adhesiveTubes10oz: 3,
      trenchWidthIn: 24,
      baseAreaSqFt: 48,
      drainAreaSqFt: 24,
      baseCuFt: 27.6,
      baseCuYd: 1.02,
      baseTons: 1.43,
      drainageHeightIn: 34,
      totalCleanStoneCuFt: 78.2,
      totalCleanStoneCuYd: 2.9,
      totalCleanStoneTons: 3.92,
      coreFillCuFt: 0,
      daylightOutletsCount: 1,
      drainPipeLinearFt: 32,
      filterFabricSqFt: 245,
      requiresGeogrid: false,
      requiresPermitCheck: false,
      geogridLayers: 0,
      geogridEmbedmentFt: 0,
      geogridAreaSqFt: 0,
      setbackPerCourseIn: 0.75,
      totalSetbackIn: 3.75,
      curveRadiusWarning: false,
      totalProjectWeightTons: 10.69,
      diyMaterialEstimateUsd: 1900,
    },
  },
  {
    id: "S2_convex_30x4_5",
    label: "30 ft × 4.5 ft convex curved wall (Allan Block 8×18, > 4 ft geogrid)",
    input: createRetainingWallInput("allanblock-8x18", {
      wallLengthFt: 30,
      exposedHeightFt: 4.5,
      shapeMode: "curved",
      curveOrientation: "convex",
      circleDiameterFt: 19.1,
      arcAngleDeg: 180,
      capIncludedInTarget: true,
    }),
    expected: {
      exposedCourses: 6,
      buriedCourses: 1,
      totalCourses: 7,
      minRequiredEmbedIn: 6,
      buriedDepthIn: 8,
      actualExposedHeightIn: 52,
      totalStructuralHeightIn: 60,
      totalFootingToTopIn: 66,
      faceAreaSqFt: 150,
      blocksPerCourse: 21,
      rawBlocks: 147,
      totalBlocks: 162,
      palletsNeeded: 5,
      exactPallets: 4.05,
      topCapArcLengthFt: 28.68,
      capCount: 22,
      adhesiveTubes10oz: 3,
      trenchWidthIn: 24,
      baseOuterRadiusFt: 9.55,
      baseInnerRadiusFt: 8.55,
      topCourseOuterRadiusFt: 9.13,
      topCourseInnerRadiusFt: 8.13,
      padInnerRadiusFt: 8.05,
      padOuterRadiusFt: 10.05,
      drainInnerRadiusFt: 7.34,
      drainOuterRadiusFt: 8.34,
      baseAreaSqFt: 56.86,
      drainAreaSqFt: 24.63,
      baseCuYd: 1.21,
      baseTons: 1.69,
      coreFillCuFt: 59.6,
      totalCleanStoneCuYd: 6.93,
      totalCleanStoneTons: 9.36,
      daylightOutletsCount: 1,
      drainPipeLinearFt: 39,
      filterFabricSqFt: 397,
      requiresGeogrid: true,
      requiresPermitCheck: true,
      geogridLayers: 3,
      geogridEmbedmentFt: 4,
      geogridAreaSqFt: 389,
      setbackPerCourseIn: 0.84,
      totalSetbackIn: 5.04,
      curveRadiusWarning: false,
      totalProjectWeightTons: 17.7,
      diyMaterialEstimateUsd: 3097,
    },
  },
  {
    id: "S3_concave_20x3_5",
    label: "20 ft × 3.5 ft concave curved wall (Versa-Lok 6×16, radius expansion)",
    input: createRetainingWallInput("versalok-6x16", {
      wallLengthFt: 20,
      exposedHeightFt: 3.5,
      shapeMode: "curved",
      curveOrientation: "concave",
      circleDiameterFt: 16.7,
      arcAngleDeg: 120,
      capIncludedInTarget: true,
    }),
    expected: {
      exposedCourses: 6,
      buriedCourses: 1,
      totalCourses: 7,
      minRequiredEmbedIn: 6,
      buriedDepthIn: 6,
      actualExposedHeightIn: 39.5,
      totalStructuralHeightIn: 45.5,
      totalFootingToTopIn: 51.5,
      blocksPerCourse: 15,
      rawBlocks: 105,
      totalBlocks: 116,
      palletsNeeded: 5,
      topCapArcLengthFt: 20.37,
      capCount: 17,
      adhesiveTubes10oz: 2,
      baseOuterRadiusFt: 9.35,
      baseInnerRadiusFt: 8.35,
      topCourseOuterRadiusFt: 9.725,
      topCourseInnerRadiusFt: 8.725,
      padInnerRadiusFt: 7.85,
      padOuterRadiusFt: 9.85,
      drainInnerRadiusFt: 9.54,
      drainOuterRadiusFt: 10.54,
      baseAreaSqFt: 37.07,
      drainAreaSqFt: 21.02,
      baseCuYd: 0.79,
      baseTons: 1.11,
      coreFillCuFt: 0,
      totalCleanStoneCuYd: 2.98,
      totalCleanStoneTons: 4.02,
      daylightOutletsCount: 1,
      drainPipeLinearFt: 28,
      filterFabricSqFt: 222,
      requiresGeogrid: true,
      requiresPermitCheck: true,
      geogridLayers: 3,
      geogridEmbedmentFt: 4,
      geogridAreaSqFt: 259,
      setbackPerCourseIn: 0.75,
      totalSetbackIn: 4.5,
      curveRadiusWarning: false,
      totalProjectWeightTons: 10.28,
      diyMaterialEstimateUsd: 1977,
    },
  },
  {
    id: "S4_circular_10ft_dia",
    label: "10 ft diameter circular firepit/tree-ring wall (Belgard 6×12)",
    input: createRetainingWallInput("belgard-6x12", {
      wallLengthFt: 31.42,
      exposedHeightFt: 2,
      shapeMode: "circular",
      curveOrientation: "convex",
      circleDiameterFt: 10,
      capIncludedInTarget: true,
    }),
    expected: {
      exposedCourses: 4,
      buriedCourses: 1,
      totalCourses: 5,
      minRequiredEmbedIn: 6,
      buriedDepthIn: 6,
      actualExposedHeightIn: 27,
      totalStructuralHeightIn: 33,
      totalFootingToTopIn: 39,
      blocksPerCourse: 32,
      rawBlocks: 160,
      totalBlocks: 176,
      palletsNeeded: 3,
      topCapArcLengthFt: 30.16,
      capCount: 34,
      adhesiveTubes10oz: 3,
      baseOuterRadiusFt: 5,
      baseInnerRadiusFt: 4.333,
      topCourseOuterRadiusFt: 4.8,
      topCourseInnerRadiusFt: 4.133333,
      padInnerRadiusFt: 3.83,
      padOuterRadiusFt: 5.5,
      drainInnerRadiusFt: 3.23,
      drainOuterRadiusFt: 4.23,
      baseAreaSqFt: 48.87,
      drainAreaSqFt: 23.46,
      baseCuYd: 1.04,
      baseTons: 1.46,
      coreFillCuFt: 0,
      totalCleanStoneCuYd: 2.33,
      totalCleanStoneTons: 3.15,
      daylightOutletsCount: 1,
      drainPipeLinearFt: 40,
      filterFabricSqFt: 279,
      requiresGeogrid: false,
      requiresPermitCheck: false,
      geogridLayers: 0,
      geogridEmbedmentFt: 0,
      geogridAreaSqFt: 0,
      setbackPerCourseIn: 0.6,
      totalSetbackIn: 2.4,
      curveRadiusWarning: false,
      totalProjectWeightTons: 8.19,
      diyMaterialEstimateUsd: 1664,
    },
  },
  {
    id: "S5_compact_12x2_garden",
    label: "12 ft × 2 ft compact garden landscape wall with caps & drainage (Pavestone 4×12)",
    input: createRetainingWallInput("pavestone-4x12", {
      wallLengthFt: 12,
      exposedHeightFt: 2,
      shapeMode: "straight",
      capIncludedInTarget: true,
    }),
    expected: {
      exposedCourses: 5,
      buriedCourses: 2,
      totalCourses: 7,
      minRequiredEmbedIn: 6,
      buriedDepthIn: 8,
      actualExposedHeightIn: 23,
      totalStructuralHeightIn: 31,
      totalFootingToTopIn: 37,
      blocksPerCourse: 13,
      rawBlocks: 91,
      totalBlocks: 101,
      palletsNeeded: 1,
      topCapArcLengthFt: 12,
      capCount: 14,
      adhesiveTubes10oz: 2,
      baseAreaSqFt: 18.75,
      drainAreaSqFt: 12,
      baseCuYd: 0.4,
      baseTons: 0.56,
      coreFillCuFt: 0,
      totalCleanStoneCuYd: 1.11,
      totalCleanStoneTons: 1.5,
      daylightOutletsCount: 1,
      drainPipeLinearFt: 20,
      filterFabricSqFt: 102,
      requiresGeogrid: false,
      requiresPermitCheck: false,
      geogridLayers: 0,
      geogridEmbedmentFt: 0,
      geogridAreaSqFt: 0,
      setbackPerCourseIn: 0.5,
      totalSetbackIn: 3,
      curveRadiusWarning: false,
      totalProjectWeightTons: 3.3,
      diyMaterialEstimateUsd: 736,
    },
  },
];

// 1. Exact 4-decimal parity checks across all 5 realistic SRW scenarios
for (const scenario of SCENARIOS) {
  await test(`Scenario parity (${scenario.id}): ${scenario.label}`, () => {
    const res = calculateSegmentalRetainingWall(scenario.input);
    for (const [key, expectedVal] of Object.entries(scenario.expected)) {
      const actualVal = res[key];
      if (typeof expectedVal === "number") {
        assertParity4(actualVal, expectedVal, `${scenario.id}.${key}`);
      } else {
        assert.deepEqual(actualVal, expectedVal, `${scenario.id}.${key}`);
      }
    }
  });
}

// 2. Convex radius contraction & geogrid trigger (> 4 ft)
await test("Convex curved wall contracts radius per course and activates geogrid above 4 ft", () => {
  const res = calculateSegmentalRetainingWall(SCENARIOS[1].input);
  const expectedSetbackFt = ((res.totalCourses - 1) * res.setbackPerCourseIn) / 12;

  assert.ok(
    res.topCourseOuterRadiusFt < res.baseOuterRadiusFt,
    "convex top outer radius must contract inward"
  );
  assert.ok(
    res.topCourseInnerRadiusFt < res.baseInnerRadiusFt,
    "convex top inner radius must contract inward"
  );
  assertParity4(
    res.baseOuterRadiusFt - res.topCourseOuterRadiusFt,
    expectedSetbackFt,
    "convex radius contraction equals total setback"
  );
  assert.ok(
    res.drainOuterRadiusFt < res.baseOuterRadiusFt,
    "convex drainage annulus sits inside the wall back face"
  );
  assert.equal(res.requiresGeogrid, true);
  assert.equal(res.requiresPermitCheck, true);
  assert.deepEqual(res.geogridCourseIndices, [2, 4, 6]);
  assert.ok(res.geogridEmbedmentFt >= 4.0);
  assert.ok(res.geogridAreaSqFt > 0);
});

// 3. Concave radius expansion & exterior drainage annulus
await test("Concave curved wall expands radius per course with exterior drainage annulus", () => {
  const res = calculateSegmentalRetainingWall(SCENARIOS[2].input);
  const expectedSetbackFt = ((res.totalCourses - 1) * res.setbackPerCourseIn) / 12;

  assert.ok(
    res.topCourseInnerRadiusFt > res.baseInnerRadiusFt,
    "concave top inner radius must expand outward"
  );
  assert.ok(
    res.topCourseOuterRadiusFt > res.baseOuterRadiusFt,
    "concave top outer radius must expand outward"
  );
  assertParity4(
    res.topCourseOuterRadiusFt - res.baseOuterRadiusFt,
    expectedSetbackFt,
    "concave radius expansion equals total setback"
  );
  assert.ok(
    res.drainInnerRadiusFt > res.baseOuterRadiusFt &&
      res.drainOuterRadiusFt > res.drainInnerRadiusFt,
    "concave drainage annulus sits outside the wall back face"
  );
});

// 4. Tight-radius curve warning boundary precision
await test("Tight-radius circular wall detects sub-minimum inner turn radius accurately", () => {
  // 6 courses Versa-Lok 6x16 (bD = 1.0 ft, 5 setback steps * 0.75" = 0.3125 ft, R_min = 2.54 ft)
  // Exact threshold OD = 2 * (minBlockTurnRadiusFt + 1.0 + 0.3125)
  const tight = calculateSegmentalRetainingWall(
    createRetainingWallInput("versalok-6x16", {
      shapeMode: "circular",
      curveOrientation: "convex",
      circleDiameterFt: 6.5,
      exposedHeightFt: 3,
      capIncludedInTarget: true,
    })
  );
  assert.equal(tight.curveRadiusWarning, true);
  assert.ok(tight.curveWarningReason && tight.curveWarningReason.includes("CURVE RADIUS WARNING"));
  assert.ok(tight.topCourseInnerRadiusFt < tight.minBlockTurnRadiusFt);

  const safe = calculateSegmentalRetainingWall(
    createRetainingWallInput("versalok-6x16", {
      shapeMode: "circular",
      curveOrientation: "convex",
      circleDiameterFt: 10,
      exposedHeightFt: 3,
      capIncludedInTarget: true,
    })
  );
  assert.equal(safe.curveRadiusWarning, false);
  assert.equal(safe.curveWarningReason, null);
});

// 5. Conservation invariants: buried course, cap count, tonnage conversions, pipe & fabric
await test("Conservation invariants: buried courses, caps, yd3 <-> US tons <-> metric tonnes, pipe & fabric", () => {
  for (const scenario of SCENARIOS) {
    const res = calculateSegmentalRetainingWall(scenario.input);

    // Buried base course invariant
    assert.ok(res.buriedCourses >= 1, `${scenario.id}: >= 1 buried course`);
    assert.ok(res.minRequiredEmbedIn >= 6, `${scenario.id}: >= 6 in embedment`);
    assert.ok(
      res.buriedDepthIn >= res.minRequiredEmbedIn,
      `${scenario.id}: buriedDepthIn >= minRequiredEmbedIn`
    );
    assert.equal(
      res.totalCourses,
      res.exposedCourses + res.buriedCourses,
      `${scenario.id}: totalCourses conservation`
    );

    // Cap count conservation
    const wasteFactor = 1 + scenario.input.wastePercent / 100;
    const expectedCaps = Math.ceil(
      ((res.topCapArcLengthFt * 12) / scenario.input.capLengthIn) * wasteFactor
    );
    assert.equal(res.capCount, expectedCaps, `${scenario.id}: exact cap count`);

    // Cubic yards <-> US tons <-> metric tonnes conversion consistency
    assertParity4(
      res.baseTons,
      Number(cubicYardsToUsTons(res.baseCuYd, res.baseDensityTonsPerYd3).toFixed(2)),
      `${scenario.id}: baseTons`
    );
    assertParity4(
      res.totalCleanStoneTons,
      Number(
        cubicYardsToUsTons(res.totalCleanStoneCuYd, res.drainDensityTonsPerYd3).toFixed(2)
      ),
      `${scenario.id}: totalCleanStoneTons`
    );

    const baseMetricT = usTonsToMetricTonnes(res.baseTons);
    const drainMetricT = usTonsToMetricTonnes(res.totalCleanStoneTons);
    assertParity4(
      metricTonnesToUsTons(baseMetricT),
      res.baseTons,
      `${scenario.id}: US tons <-> metric tonnes roundtrip (base)`
    );
    assertParity4(
      metricTonnesToUsTons(drainMetricT),
      res.totalCleanStoneTons,
      `${scenario.id}: US tons <-> metric tonnes roundtrip (drain)`
    );
    assert.equal(
      formatMassTons(res.baseTons, true),
      `${(res.baseTons * US_TON_TO_METRIC_TONNE).toFixed(2)} t`
    );
    assert.equal(
      formatVolYd3(res.totalCleanStoneCuYd, true),
      `${(res.totalCleanStoneCuYd * CU_YD_TO_CU_M).toFixed(2)} m³`
    );
    assertParity4(
      cubicYardsToCubicMeters(res.baseCuYd),
      res.baseCuYd * CU_YD_TO_CU_M,
      `${scenario.id}: yd3 -> m3`
    );

    // Drain pipe & geotextile positive & bounded
    assert.ok(res.drainPipeLinearFt >= res.daylightOutletsCount * 8);
    assert.ok(res.filterFabricSqFt > 0);
  }

  // Disabling caps yields exactly 0 caps and lowers total adhesive usage
  const withCaps = calculateSegmentalRetainingWall(SCENARIOS[0].input);
  const noCaps = calculateSegmentalRetainingWall({
    ...SCENARIOS[0].input,
    includeCapCourse: false,
  });
  assert.equal(noCaps.capCount, 0);
  assert.ok(noCaps.adhesiveTubes10oz <= withCaps.adhesiveTubes10oz);
});

// 6. Monotonic invariants in wall length, height, and surcharge
await test("Monotonic invariants: blocks, gravel, pipe, fabric & cost scale monotonically with length & height", () => {
  const lengths = [12, 24, 48, 84];
  const byLen = lengths.map((wallLengthFt) =>
    calculateSegmentalRetainingWall(
      createRetainingWallInput("versalok-6x16", {
        wallLengthFt,
        exposedHeightFt: 3,
        capIncludedInTarget: true,
      })
    )
  );
  for (let i = 1; i < byLen.length; i++) {
    assert.ok(byLen[i].totalBlocks > byLen[i - 1].totalBlocks);
    assert.ok(byLen[i].capCount > byLen[i - 1].capCount);
    assert.ok(byLen[i].baseCuYd > byLen[i - 1].baseCuYd);
    assert.ok(byLen[i].totalCleanStoneCuYd > byLen[i - 1].totalCleanStoneCuYd);
    assert.ok(byLen[i].drainPipeLinearFt > byLen[i - 1].drainPipeLinearFt);
    assert.ok(byLen[i].filterFabricSqFt > byLen[i - 1].filterFabricSqFt);
    assert.ok(byLen[i].diyMaterialEstimateUsd > byLen[i - 1].diyMaterialEstimateUsd);
  }
  // Daylight outlets scale every 40 ft: 12 -> 1, 24 -> 1, 48 -> 2, 84 -> 3
  assert.deepEqual(
    byLen.map((r) => r.daylightOutletsCount),
    [1, 1, 2, 3]
  );

  const heights = [2, 3, 4.5, 6];
  const byHeight = heights.map((exposedHeightFt) =>
    calculateSegmentalRetainingWall(
      createRetainingWallInput("versalok-6x16", {
        wallLengthFt: 24,
        exposedHeightFt,
        capIncludedInTarget: true,
      })
    )
  );
  for (let i = 1; i < byHeight.length; i++) {
    assert.ok(byHeight[i].totalCourses > byHeight[i - 1].totalCourses);
    assert.ok(byHeight[i].totalBlocks > byHeight[i - 1].totalBlocks);
    assert.ok(byHeight[i].totalCleanStoneCuYd > byHeight[i - 1].totalCleanStoneCuYd);
    assert.ok(byHeight[i].filterFabricSqFt > byHeight[i - 1].filterFabricSqFt);
    assert.ok(byHeight[i].geogridAreaSqFt >= byHeight[i - 1].geogridAreaSqFt);
  }

  // Surcharge escalation increases geogrid embedment ratio (flat 0.70 < slope 0.75 < driveway 0.85)
  const flatTall = calculateSegmentalRetainingWall(
    createRetainingWallInput("versalok-6x16", {
      wallLengthFt: 30,
      exposedHeightFt: 6,
      surcharge: "none",
    })
  );
  const slopeTall = calculateSegmentalRetainingWall(
    createRetainingWallInput("versalok-6x16", {
      wallLengthFt: 30,
      exposedHeightFt: 6,
      surcharge: "slope",
    })
  );
  const driveTall = calculateSegmentalRetainingWall(
    createRetainingWallInput("versalok-6x16", {
      wallLengthFt: 30,
      exposedHeightFt: 6,
      surcharge: "driveway",
    })
  );
  assert.ok(flatTall.geogridEmbedmentFt < slopeTall.geogridEmbedmentFt);
  assert.ok(slopeTall.geogridEmbedmentFt < driveTall.geogridEmbedmentFt);
});

// 7. Running-bond half-blocks & companion engines (Gravel, CMU Wall, CMU Fill, Timber)
await test("Running-bond half-blocks & companion engines (CMU wall, gravel, timber, CMU fill)", () => {
  assert.equal(BLOCK_PRESETS.length, 5);
  // Straight 6-course wall with 2 open ends -> 3 alternating courses * 2 = 6 half-blocks
  assert.equal(estimateRunningBondHalfBlocks(6, 2), 6);
  // Closed 360° circular ring -> 0 open ends -> 0 half-blocks
  assert.equal(estimateRunningBondHalfBlocks(5, 0), 0);

  // Running-bond CMU wall with openings, bond beam & lintels
  const cmuWall = calculateCinderBlockWall({
    blockSizeId: "8x8x16",
    wallLengthFt: 24,
    wallHeightFt: 8,
    cornersAndEnds: 2,
    doorCount: 1,
    doorWidthFt: 3,
    doorHeightFt: 6.67,
    windowCount: 1,
    windowWidthFt: 4,
    windowHeightFt: 3,
    bondBeamCourses: 1,
    wastePercent: 10,
  });
  assert.equal(cmuWall.courses, 12);
  assert.ok(cmuWall.halfCornerBlocks > 0, "running-bond half-blocks computed");
  assert.equal(cmuWall.totalLintelCount, 2);
  assert.equal(cmuWall.lintels[0].minLintelLengthIn, 52); // 36" door + 16" bearing
  assert.equal(cmuWall.lintels[1].minLintelLengthIn, 64); // 48" window + 16" bearing

  // Standalone gravel engine
  const gravel = calculateRetainingWallGravel({
    wallLengthFt: 24,
    totalWallHeightFt: 3.5,
    trenchWidthIn: 24,
    compactedBaseDepthIn: 6,
    compactionFactorPct: 15,
    drainageBackfillWidthIn: 12,
    includeHollowCoreFill: false,
    hollowBlockCount: 0,
    cuFtPerBlockCore: 0,
    bulkPricePerTonUsd: 55,
    deliveryFeeUsd: 125,
    bagPrice50LbUsd: 6.5,
  });
  assertParity4(gravel.combinedCuYd, gravel.baseOrderCuYd + gravel.cleanStoneCuYd, "gravel combinedCuYd");
  assertParity4(gravel.combinedTons, gravel.baseOrderTons + gravel.cleanStoneTons, "gravel combinedTons");
  assert.ok(gravel.bulkSavingsUsd > 0, "bulk delivery beats 50-lb bags on 24 ft wall");

  // Timber retaining wall + deadman cut-plan solver
  const timber = calculateTimberRetainingWall({
    wallLengthFt: 24,
    exposedHeightFt: 3,
    profileId: "6x6-pt",
    stockLengthFt: 8,
    deadmanSpacingFt: 6,
    wastePercent: 10,
  });
  assert.ok(timber.deadmanUnitsCount > 0);
  assert.ok(timber.deadmanTimbersCount > 0);
  const cutPlan = solveTimberDeadmanStock(5, 4.0, 8, 2.5);
  assert.equal(cutPlan.sticksNeeded, 5);
  assert.equal(cutPlan.stockSteppedUp, false);

  // CMU core fill engine
  const fill = calculateCmuBlockFill({
    wallLengthFt: 24,
    wallHeightFt: 8,
    cmuSize: "8in",
    groutSchedule: "32oc",
    bondBeamCourses: 1,
    wastePercent: 10,
  });
  assert.equal(fill.courses, 12);
  assert.ok(fill.groutVolumeCuYd > 0);
  assert.ok(fill.rebarSticks20Ft >= 1);
});

// 8. Optional direct live-parity verification against production engine when SRW_PRODUCTION_ENGINE_PATH is set
if (process.env.SRW_PRODUCTION_ENGINE_PATH) {
  await test("Live 4-decimal parity against production retainingWallEngine.ts across all 5 scenarios", async () => {
    const prod = await import(
      pathToFileURL(process.env.SRW_PRODUCTION_ENGINE_PATH).href
    );
    for (const scenario of SCENARIOS) {
      const actual = calculateSegmentalRetainingWall(scenario.input);
      const prodRes = prod.calculateSegmentalRetainingWall(scenario.input);
      const keys = Object.keys(prodRes);
      assert.deepEqual(Object.keys(actual), keys, `${scenario.id}: identical result keys`);
      for (const k of keys) {
        if (typeof prodRes[k] === "number") {
          assertParity4(actual[k], prodRes[k], `live.${scenario.id}.${k}`);
        } else {
          assert.deepEqual(actual[k], prodRes[k], `live.${scenario.id}.${k}`);
        }
      }
    }
  });
}

console.log(`\nALL ${passed} TESTS PASSED (0 errors).`);
