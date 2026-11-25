/**
 * Deterministic, pixel-based dominant garment colour extraction engine.
 *
 * Uses actual image RGBA pixels (no AI guessing):
 *  1. Detects uniform studio backdrops from the image perimeter and excludes
 *     exterior background pixels via CIELAB-guided flood fill while preserving
 *     enclosed garment colours (such as white collars, stripes, or linings).
 *  2. Applies center-weighted spatial importance so central apparel tones outweigh
 *     corner shadows.
 *  3. Clusters foreground pixels in perceptual CIELAB space using deterministic
 *     farthest-point seeding + k-means refinement.
 *  4. Merges duplicate/near-identical shades by perceptual ΔE distance and filters
 *     tiny noise clusters.
 *  5. Maps each representative HEX colour to an apparel-friendly colour name via
 *     exact nearest-LAB dictionary lookup.
 */

export interface DetectedColor {
  id: string;
  hex: string;
  name: string;
  coverage: number; // 0..100 percentage of foreground garment pixels
  r: number;
  g: number;
  b: number;
  sourceLabel?: string;
}

export interface ColorExtractionOptions {
  maxColors?: number; // Default 5 (recommended 3..6)
  mergeDeltaE?: number; // Default 17 in CIELAB space
  minCoverage?: number; // Default 0.02 (2% of foreground pixels)
  sourceLabel?: string;
}

interface LabColor {
  l: number;
  a: number;
  b: number;
}

interface NamedApparelColor {
  name: string;
  hex: string;
  lab: LabColor;
}

// --- Colour Space Math (sRGB <-> CIELAB D65) ---

function clampByte(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)));
}

export function rgbToHex(r: number, g: number, b: number): string {
  return (
    '#' +
    clampByte(r).toString(16).padStart(2, '0') +
    clampByte(g).toString(16).padStart(2, '0') +
    clampByte(b).toString(16).padStart(2, '0')
  ).toUpperCase();
}

export function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  const clean = hex.trim().replace(/^#/, '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null;
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16),
  };
}

function srgbChannelToLinear(c: number): number {
  const v = c / 255;
  return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
}

export function rgbToLab(r: number, g: number, b: number): LabColor {
  const rl = srgbChannelToLinear(r);
  const gl = srgbChannelToLinear(g);
  const bl = srgbChannelToLinear(b);

  // sRGB -> XYZ (D65)
  const x = (rl * 0.4124564 + gl * 0.3575761 + bl * 0.1804375) / 0.95047;
  const y = rl * 0.2126729 + gl * 0.7151522 + bl * 0.072175;
  const z = (rl * 0.0193339 + gl * 0.119192 + bl * 0.9503041) / 1.08883;

  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const fx = f(x);
  const fy = f(y);
  const fz = f(z);

  return {
    l: 116 * fy - 16,
    a: 500 * (fx - fy),
    b: 200 * (fy - fz),
  };
}

export function labDeltaE(c1: LabColor, c2: LabColor): number {
  const dl = c1.l - c2.l;
  const da = c1.a - c2.a;
  const db = c1.b - c2.b;
  return Math.sqrt(dl * dl + da * da + db * db);
}

export function hexDeltaE(hexA: string, hexB: string): number {
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  if (!a || !b) return 999;
  return labDeltaE(rgbToLab(a.r, a.g, a.b), rgbToLab(b.r, b.g, b.b));
}

// --- Curated Apparel & Uniform Colour Dictionary ---

const RAW_APPAREL_PALETTE: Array<[string, string]> = [
  // Blacks, Charcoals & Greys
  ['Jet Black', '#121212'],
  ['Onyx Black', '#1E2022'],
  ['Charcoal', '#36393F'],
  ['Graphite Grey', '#4B4E54'],
  ['Slate Grey', '#646B73'],
  ['Steel Grey', '#7E8690'],
  ['Heather Grey', '#9AA0A6'],
  ['Silver Grey', '#BCC1C6'],
  ['Light Grey', '#D6D9DC'],
  ['Ash Grey', '#E5E7E9'],

  // Whites & Creams
  ['Crisp White', '#F9F9F9'],
  ['Off White', '#F2EFE9'],
  ['Ivory', '#EFEAD8'],
  ['Warm Cream', '#EAE0CC'],
  ['Pearl', '#E6E3DC'],

  // Navies & Blues
  ['Midnight Navy', '#141E30'],
  ['Navy Blue', '#1B2D4F'],
  ['Classic Navy', '#223A66'],
  ['Deep Indigo', '#28356B'],
  ['Royal Blue', '#2454A6'],
  ['Cobalt Blue', '#1D4ED8'],
  ['Corporate Blue', '#2B5B84'],
  ['Steel Blue', '#4B6F8C'],
  ['Denim Blue', '#4A6984'],
  ['Slate Blue', '#5C7696'],
  ['Airforce Blue', '#5D8AA8'],
  ['Sky Blue', '#77B5E5'],
  ['Powder Blue', '#A8CBE8'],
  ['Ice Blue', '#CFE2F3'],
  ['Azure Blue', '#0284C7'],
  ['Petrol Blue', '#1B4D5C'],
  ['Teal Blue', '#1F6F78'],
  ['Deep Teal', '#134E4A'],
  ['Turquoise', '#2AA198'],
  ['Aqua', '#67C5C2'],

  // Greens
  ['Dark Forest', '#183629'],
  ['Forest Green', '#224C37'],
  ['Bottle Green', '#1F5C3F'],
  ['Emerald Green', '#167954'],
  ['Hunter Green', '#2F5233'],
  ['Olive Green', '#556B2F'],
  ['Army Olive', '#4B5320'],
  ['Moss Green', '#6B7B4A'],
  ['Sage Green', '#8EA085'],
  ['Mint Green', '#98D4B8'],
  ['Lime Green', '#7CB342'],
  ['Hi-Vis Lime', '#B6E61D'],

  // Neutrals, Khakis, Browns & Sands
  ['Sand Beige', '#D8C7AE'],
  ['Warm Sand', '#CBB597'],
  ['Stone Beige', '#C5BFB2'],
  ['Khaki', '#B8A47E'],
  ['Desert Khaki', '#A99269'],
  ['Camel Tan', '#B78752'],
  ['Warm Taupe', '#8F7E6E'],
  ['Mocha Brown', '#6E513D'],
  ['Chestnut Brown', '#7A422B'],
  ['Chocolate Brown', '#4A2F24'],
  ['Espresso Brown', '#36231B'],
  ['Cognac', '#9A542E'],

  // Reds, Burgundies & Pinks
  ['Deep Maroon', '#541923'],
  ['Burgundy', '#6D1D2C'],
  ['Wine Red', '#7C2438'],
  ['Crimson Red', '#A61C2B'],
  ['Signal Red', '#C82333'],
  ['Brick Red', '#A63A2E'],
  ['Terracotta', '#B85D43'],
  ['Rust Orange', '#B54B2A'],
  ['Burnt Orange', '#C85A17'],
  ['Safety Orange', '#E8611A'],
  ['Coral', '#DE6B5B'],
  ['Dusty Rose', '#C28A8E'],
  ['Blush Pink', '#E4B8BE'],
  ['Magenta', '#A8266A'],

  // Yellows & Golds
  ['Mustard Gold', '#C69222'],
  ['Ochre Gold', '#B98324'],
  ['Amber Gold', '#D99B26'],
  ['Soft Gold', '#D4B46A'],
  ['Warm Yellow', '#E7B938'],
  ['Safety Yellow', '#F2D024'],
  ['Butter Yellow', '#EFE09D'],

  // Purples
  ['Deep Plum', '#422040'],
  ['Aubergine', '#5A2A52'],
  ['Royal Purple', '#5B3A8C'],
  ['Violet', '#7453A6'],
  ['Lavender', '#B7A4D4'],
];

const APPAREL_PALETTE: NamedApparelColor[] = RAW_APPAREL_PALETTE.map(([name, hex]) => {
  const rgb = hexToRgb(hex)!;
  return { name, hex, lab: rgbToLab(rgb.r, rgb.g, rgb.b) };
});

/**
 * Finds the closest apparel colour name for a HEX value using perceptual CIELAB distance.
 */
export function getNearestApparelColorName(hex: string): string {
  const rgb = hexToRgb(hex);
  if (!rgb) return 'Custom Colour';
  const target = rgbToLab(rgb.r, rgb.g, rgb.b);

  let bestName = 'Custom Colour';
  let bestDist = Infinity;
  for (let i = 0; i < APPAREL_PALETTE.length; i++) {
    const entry = APPAREL_PALETTE[i];
    const dist = labDeltaE(target, entry.lab);
    if (dist < bestDist) {
      bestDist = dist;
      bestName = entry.name;
    }
  }
  return bestName;
}

// --- Core Pixel Analysis Engine ---

interface QuantizedBucket {
  weight: number;
  count: number;
  sumR: number;
  sumG: number;
  sumB: number;
  lab: LabColor;
}

interface ColorCluster {
  r: number;
  g: number;
  b: number;
  lab: LabColor;
  weight: number;
  pixelCount: number;
}

/**
 * Extracts 3–6 (configurable) representative garment colours directly from RGBA pixel data.
 * Pure & deterministic — runs in both browser and Node tests.
 */
export function extractDominantColorsFromRgba(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  options: ColorExtractionOptions = {}
): DetectedColor[] {
  const maxColors = Math.max(1, Math.min(8, options.maxColors ?? 5));
  const mergeDeltaE = options.mergeDeltaE ?? 17;
  const minCoverage = options.minCoverage ?? 0.02;

  if (!rgba || width <= 0 || height <= 0 || rgba.length < width * height * 4) {
    return [];
  }

  const totalPixels = width * height;

  // Step 1: Detect uniform studio backdrop colour from outer perimeter pixels
  const borderBandX = Math.max(1, Math.floor(width * 0.04));
  const borderBandY = Math.max(1, Math.floor(height * 0.04));
  const borderBuckets = new Map<string, { count: number; sumR: number; sumG: number; sumB: number }>();
  let opaqueBorderCount = 0;

  for (let y = 0; y < height; y++) {
    const isTopOrBottom = y < borderBandY || y >= height - borderBandY;
    for (let x = 0; x < width; x++) {
      if (!isTopOrBottom && x >= borderBandX && x < width - borderBandX) continue;
      const idx = (y * width + x) * 4;
      if (rgba[idx + 3] < 128) continue;
      opaqueBorderCount++;
      const r = rgba[idx];
      const g = rgba[idx + 1];
      const b = rgba[idx + 2];
      const key = `${r >> 4},${g >> 4},${b >> 4}`;
      const existing = borderBuckets.get(key);
      if (existing) {
        existing.count++;
        existing.sumR += r;
        existing.sumG += g;
        existing.sumB += b;
      } else {
        borderBuckets.set(key, { count: 1, sumR: r, sumG: g, sumB: b });
      }
    }
  }

  let bgLab: LabColor | null = null;
  let bgFloodThreshold = 13;
  if (opaqueBorderCount > 0) {
    let topBorderBucket: { count: number; sumR: number; sumG: number; sumB: number } | null = null;
    for (const bucket of borderBuckets.values()) {
      if (!topBorderBucket || bucket.count > topBorderBucket.count) {
        topBorderBucket = bucket;
      }
    }
    if (topBorderBucket) {
      const candidateLab = rgbToLab(
        topBorderBucket.sumR / topBorderBucket.count,
        topBorderBucket.sumG / topBorderBucket.count,
        topBorderBucket.sumB / topBorderBucket.count
      );
      // Count total perimeter pixels within ΔE <= 14 of candidate backdrop
      let matchingBorderPixels = 0;
      for (const bucket of borderBuckets.values()) {
        const bLab = rgbToLab(
          bucket.sumR / bucket.count,
          bucket.sumG / bucket.count,
          bucket.sumB / bucket.count
        );
        if (labDeltaE(candidateLab, bLab) <= 14) {
          matchingBorderPixels += bucket.count;
        }
      }
      if (matchingBorderPixels / opaqueBorderCount >= 0.42) {
        bgLab = candidateLab;
        // Tighter threshold on bright white studio paper so off-white fabric isn't eaten
        bgFloodThreshold = candidateLab.l > 92 ? 9.5 : 12.5;
      }
    }
  }

  // Step 2: Exterior BFS flood-fill from image edges to mask out studio background
  // Preserves interior white/neutral garment parts (collars, buttons, stripes, panels)
  const bgMask = new Uint8Array(totalPixels); // 1 = exterior background
  if (bgLab) {
    const queue = new Int32Array(totalPixels);
    let qHead = 0;
    let qTail = 0;

    const trySeed = (x: number, y: number) => {
      const pIdx = y * width + x;
      if (bgMask[pIdx]) return;
      const off = pIdx * 4;
      if (rgba[off + 3] < 128) {
        bgMask[pIdx] = 1;
        queue[qTail++] = pIdx;
        return;
      }
      const pLab = rgbToLab(rgba[off], rgba[off + 1], rgba[off + 2]);
      if (labDeltaE(pLab, bgLab!) <= bgFloodThreshold) {
        bgMask[pIdx] = 1;
        queue[qTail++] = pIdx;
      }
    };

    for (let x = 0; x < width; x++) {
      trySeed(x, 0);
      trySeed(x, height - 1);
    }
    for (let y = 1; y < height - 1; y++) {
      trySeed(0, y);
      trySeed(width - 1, y);
    }

    while (qHead < qTail) {
      const pIdx = queue[qHead++];
      const x = pIdx % width;
      const y = (pIdx - x) / width;

      // 4-connected neighbors
      if (x > 0) trySeed(x - 1, y);
      if (x + 1 < width) trySeed(x + 1, y);
      if (y > 0) trySeed(x, y - 1);
      if (y + 1 < height) trySeed(x, y + 1);
    }
  }

  // Count remaining foreground pixels; if > 92% were masked (e.g. white uniform on white backdrop),
  // fall back to sampling the central garment zone.
  let foregroundCount = 0;
  let opaqueCount = 0;
  for (let i = 0; i < totalPixels; i++) {
    if (rgba[i * 4 + 3] < 128) continue;
    opaqueCount++;
    if (!bgMask[i]) foregroundCount++;
  }
  if (opaqueCount === 0) return [];

  const useCenterFallback = foregroundCount / opaqueCount < 0.08;

  // Step 3: Build center-weighted quantized LAB histogram of foreground pixels
  const buckets = new Map<string, QuantizedBucket>();
  const cx = width / 2;
  const cy = height / 2;
  const rx = Math.max(1, width * 0.48);
  const ry = Math.max(1, height * 0.48);
  let totalForegroundPixels = 0;

  for (let y = 0; y < height; y++) {
    const dy = (y - cy) / ry;
    for (let x = 0; x < width; x++) {
      const pIdx = y * width + x;
      const off = pIdx * 4;
      if (rgba[off + 3] < 128) continue;

      const dx = (x - cx) / rx;
      const distSq = dx * dx + dy * dy;

      if (useCenterFallback) {
        // Keep central 65% ellipse
        if (distSq > 0.72) continue;
      } else if (bgMask[pIdx]) {
        continue;
      }

      totalForegroundPixels++;
      const r = rgba[off];
      const g = rgba[off + 1];
      const b = rgba[off + 2];
      const lab = rgbToLab(r, g, b);

      // Center spatial weighting: central garment gets 1.75x, outer rim 0.75x
      const spatialWeight = distSq <= 0.6 ? 1.75 : distSq <= 1.0 ? 1.25 : 0.75;

      // Quantize in CIELAB (6-unit cells) to preserve perceptual fidelity
      const ql = Math.round(lab.l / 6);
      const qa = Math.round(lab.a / 6);
      const qb = Math.round(lab.b / 6);
      const key = `${ql},${qa},${qb}`;

      const existing = buckets.get(key);
      if (existing) {
        existing.weight += spatialWeight;
        existing.count += 1;
        existing.sumR += r;
        existing.sumG += g;
        existing.sumB += b;
      } else {
        buckets.set(key, {
          weight: spatialWeight,
          count: 1,
          sumR: r,
          sumG: g,
          sumB: b,
          lab,
        });
      }
    }
  }

  if (buckets.size === 0 || totalForegroundPixels === 0) return [];

  // Recompute accurate average LAB for each quantized bucket
  const bucketList: QuantizedBucket[] = [];
  for (const b of buckets.values()) {
    const avgR = b.sumR / b.count;
    const avgG = b.sumG / b.count;
    const avgB = b.sumB / b.count;
    bucketList.push({
      ...b,
      lab: rgbToLab(avgR, avgG, avgB),
    });
  }
  bucketList.sort((a, b) => b.weight - a.weight);

  // Step 4: Deterministic farthest-point seeding + weighted k-means in CIELAB space
  const k = Math.min(Math.max(maxColors * 2, 8), bucketList.length);
  const centroids: LabColor[] = [{ ...bucketList[0].lab }];

  while (centroids.length < k) {
    let bestBucket: QuantizedBucket | null = null;
    let bestScore = -1;
    for (let i = 0; i < bucketList.length; i++) {
      const candidate = bucketList[i];
      let minDist = Infinity;
      for (let c = 0; c < centroids.length; c++) {
        const d = labDeltaE(candidate.lab, centroids[c]);
        if (d < minDist) minDist = d;
      }
      // Balance perceptual distinctness with visual prominence (ignore tiny 1-pixel noise outliers)
      const score = minDist * minDist * Math.sqrt(candidate.weight);
      if (score > bestScore) {
        bestScore = score;
        bestBucket = candidate;
      }
    }
    if (!bestBucket) break;
    centroids.push({ ...bestBucket.lab });
  }

  const assignments = new Int32Array(bucketList.length);
  for (let iter = 0; iter < 12; iter++) {
    let changed = false;
    for (let i = 0; i < bucketList.length; i++) {
      const bLab = bucketList[i].lab;
      let bestIdx = 0;
      let bestDist = Infinity;
      for (let c = 0; c < centroids.length; c++) {
        const d = labDeltaE(bLab, centroids[c]);
        if (d < bestDist) {
          bestDist = d;
          bestIdx = c;
        }
      }
      if (assignments[i] !== bestIdx) {
        assignments[i] = bestIdx;
        changed = true;
      }
    }

    const sumL = new Float64Array(centroids.length);
    const sumA = new Float64Array(centroids.length);
    const sumB = new Float64Array(centroids.length);
    const sumW = new Float64Array(centroids.length);

    for (let i = 0; i < bucketList.length; i++) {
      const cIdx = assignments[i];
      const b = bucketList[i];
      sumL[cIdx] += b.lab.l * b.weight;
      sumA[cIdx] += b.lab.a * b.weight;
      sumB[cIdx] += b.lab.b * b.weight;
      sumW[cIdx] += b.weight;
    }

    for (let c = 0; c < centroids.length; c++) {
      if (sumW[c] > 0) {
        centroids[c] = {
          l: sumL[c] / sumW[c],
          a: sumA[c] / sumW[c],
          b: sumB[c] / sumW[c],
        };
      }
    }
    if (!changed) break;
  }

  // Aggregate final cluster RGB averages and pixel counts
  const rawClusters: ColorCluster[] = [];
  for (let c = 0; c < centroids.length; c++) {
    let sumR = 0;
    let sumG = 0;
    let sumB = 0;
    let totalW = 0;
    let pixelCount = 0;

    for (let i = 0; i < bucketList.length; i++) {
      if (assignments[i] !== c) continue;
      const b = bucketList[i];
      sumR += (b.sumR / b.count) * b.weight;
      sumG += (b.sumG / b.count) * b.weight;
      sumB += (b.sumB / b.count) * b.weight;
      totalW += b.weight;
      pixelCount += b.count;
    }

    if (pixelCount > 0 && totalW > 0) {
      const r = clampByte(sumR / totalW);
      const g = clampByte(sumG / totalW);
      const b = clampByte(sumB / totalW);
      rawClusters.push({
        r,
        g,
        b,
        lab: rgbToLab(r, g, b),
        weight: totalW,
        pixelCount,
      });
    }
  }

  rawClusters.sort((a, b) => b.weight - a.weight);

  // Step 5: Merge perceptually similar shades (ΔE < mergeDeltaE)
  const merged: ColorCluster[] = [];
  for (const cluster of rawClusters) {
    let mergedIntoExisting = false;
    for (const target of merged) {
      if (labDeltaE(cluster.lab, target.lab) < mergeDeltaE) {
        const combinedWeight = target.weight + cluster.weight;
        target.r = clampByte((target.r * target.weight + cluster.r * cluster.weight) / combinedWeight);
        target.g = clampByte((target.g * target.weight + cluster.g * cluster.weight) / combinedWeight);
        target.b = clampByte((target.b * target.weight + cluster.b * cluster.weight) / combinedWeight);
        target.lab = rgbToLab(target.r, target.g, target.b);
        target.weight = combinedWeight;
        target.pixelCount += cluster.pixelCount;
        mergedIntoExisting = true;
        break;
      }
    }
    if (!mergedIntoExisting) {
      merged.push({ ...cluster });
    }
  }

  merged.sort((a, b) => b.weight - a.weight);

  // Step 6: Filter tiny noise clusters while preserving at least 1 colour
  const significant = merged.filter((c, idx) => {
    const share = c.pixelCount / totalForegroundPixels;
    return idx === 0 || share >= minCoverage;
  });

  // Deduplicate identical names by keeping distinct shades (append subtle disambiguator only if needed)
  const usedNames = new Map<string, number>();
  return significant.slice(0, maxColors).map((c) => {
    const hex = rgbToHex(c.r, c.g, c.b);
    let name = getNearestApparelColorName(hex);
    const seen = usedNames.get(name) || 0;
    usedNames.set(name, seen + 1);
    if (seen > 0) {
      name = c.lab.l < 40 ? `Deep ${name}` : c.lab.l > 75 ? `Light ${name}` : `${name} ${seen + 1}`;
    }
    const coverage = Math.max(1, Math.round((c.pixelCount / totalForegroundPixels) * 100));
    return {
      id: `det-${hex.slice(1)}-${seen}`,
      hex,
      name,
      coverage,
      r: c.r,
      g: c.g,
      b: c.b,
      sourceLabel: options.sourceLabel,
    };
  });
}

/**
 * Merges detected colour lists across multiple product photographs, collapsing
 * duplicate and near-identical shades across images.
 */
export function mergeDetectedColorLists(
  lists: DetectedColor[][],
  maxColors: number = 5,
  mergeDeltaE: number = 17
): DetectedColor[] {
  const flat = lists.flat();
  if (flat.length === 0) return [];

  const buckets: Array<{
    r: number;
    g: number;
    b: number;
    lab: LabColor;
    score: number;
    sources: Set<string>;
  }> = [];

  // Process strongest colours first
  const sorted = [...flat].sort((a, b) => b.coverage - a.coverage);

  for (const item of sorted) {
    const lab = rgbToLab(item.r, item.g, item.b);
    let matched = false;
    for (const bucket of buckets) {
      if (labDeltaE(lab, bucket.lab) < mergeDeltaE) {
        const nextScore = bucket.score + item.coverage;
        bucket.r = clampByte((bucket.r * bucket.score + item.r * item.coverage) / nextScore);
        bucket.g = clampByte((bucket.g * bucket.score + item.g * item.coverage) / nextScore);
        bucket.b = clampByte((bucket.b * bucket.score + item.b * item.coverage) / nextScore);
        bucket.lab = rgbToLab(bucket.r, bucket.g, bucket.b);
        bucket.score = nextScore;
        if (item.sourceLabel) bucket.sources.add(item.sourceLabel);
        matched = true;
        break;
      }
    }
    if (!matched) {
      buckets.push({
        r: item.r,
        g: item.g,
        b: item.b,
        lab,
        score: item.coverage,
        sources: new Set(item.sourceLabel ? [item.sourceLabel] : []),
      });
    }
  }

  buckets.sort((a, b) => b.score - a.score);
  const top = buckets.slice(0, Math.max(1, Math.min(8, maxColors)));
  const totalScore = top.reduce((acc, b) => acc + b.score, 0) || 1;
  const usedNames = new Map<string, number>();

  return top.map((b) => {
    const hex = rgbToHex(b.r, b.g, b.b);
    let name = getNearestApparelColorName(hex);
    const seen = usedNames.get(name) || 0;
    usedNames.set(name, seen + 1);
    if (seen > 0) {
      name = b.lab.l < 40 ? `Deep ${name}` : b.lab.l > 75 ? `Light ${name}` : `${name} ${seen + 1}`;
    }
    const sourceArr = Array.from(b.sources);
    return {
      id: `det-${hex.slice(1)}-${seen}`,
      hex,
      name,
      coverage: Math.max(1, Math.round((b.score / totalScore) * 100)),
      r: b.r,
      g: b.g,
      b: b.b,
      sourceLabel:
        sourceArr.length > 1
          ? `${sourceArr.length} photos`
          : sourceArr[0] || undefined,
    };
  });
}

// --- Browser Image/Blob Canvas Samplers ---

const MAX_ANALYSIS_DIM = 180;

function sampleSourceToRgba(
  source: CanvasImageSource,
  naturalWidth: number,
  naturalHeight: number
): { rgba: Uint8ClampedArray; width: number; height: number } {
  const scale = Math.min(1, MAX_ANALYSIS_DIM / Math.max(naturalWidth, naturalHeight, 1));
  const width = Math.max(1, Math.round(naturalWidth * scale));
  const height = Math.max(1, Math.round(naturalHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    throw new Error('Canvas 2D context is unavailable for pixel colour analysis.');
  }
  ctx.drawImage(source, 0, 0, width, height);
  const imageData = ctx.getImageData(0, 0, width, height);
  return { rgba: imageData.data, width, height };
}

function loadImageElement(src: string, useCors: boolean): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (useCors) img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not decode image for colour analysis.'));
    img.src = src;
  });
}

/**
 * Extracts dominant garment colours directly from a browser File or Blob.
 */
export async function extractDominantColorsFromBlob(
  blob: Blob,
  options: ColorExtractionOptions = {}
): Promise<DetectedColor[]> {
  if (typeof document === 'undefined') return [];

  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(blob);
      try {
        const { rgba, width, height } = sampleSourceToRgba(bitmap, bitmap.width, bitmap.height);
        return extractDominantColorsFromRgba(rgba, width, height, options);
      } finally {
        bitmap.close();
      }
    } catch {
      // Fall through to HTMLImageElement loader
    }
  }

  const objectUrl = URL.createObjectURL(blob);
  try {
    const img = await loadImageElement(objectUrl, false);
    const { rgba, width, height } = sampleSourceToRgba(
      img,
      img.naturalWidth || img.width,
      img.naturalHeight || img.height
    );
    return extractDominantColorsFromRgba(rgba, width, height, options);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Extracts dominant garment colours from a CORS-enabled image URL (e.g. Cloudinary).
 */
export async function extractDominantColorsFromUrl(
  url: string,
  options: ColorExtractionOptions = {}
): Promise<DetectedColor[]> {
  if (typeof document === 'undefined' || !url) return [];
  const img = await loadImageElement(url, true);
  const { rgba, width, height } = sampleSourceToRgba(
    img,
    img.naturalWidth || img.width,
    img.naturalHeight || img.height
  );
  return extractDominantColorsFromRgba(rgba, width, height, options);
}
