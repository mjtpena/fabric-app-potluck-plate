import { useMemo } from 'react';

import { useReducedMotion, useThemeColors } from '@x10/shared/ui';

import { COURSE_LABELS, COURSES, MAX_DISPLAY_COVERAGE } from '../domain/config';
import type { CourseCoverage, DietGroupStatus, DuplicatePair } from '../domain/rules';
import type { Course, Dish } from '../model';

export type PlateLens = 'coverage' | 'diets' | 'bringers' | 'logistics' | 'duplicates';

export interface PlateStageProps {
  coverage: CourseCoverage[];
  dietGroups: DietGroupStatus[];
  duplicates: DuplicatePair[];
  dishes: Dish[];
  lens: PlateLens;
  viewAs: 'host' | 'guest';
  currentSub: string;
  focusId: string | null;
  onSelect: (id: string | null) => void;
}

const CX = 400;
const CY = 360;
const PLATE_R = 292;
const RIM_INNER_R = 236;
const WELL_R = 212;
const RING_R = 224;
const INNER_HUB_R = 46;

function polar(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

function arcPath(cx: number, cy: number, r: number, startDeg: number, endDeg: number): string {
  const s = polar(cx, cy, r, startDeg);
  const e = polar(cx, cy, r, endDeg);
  const large = endDeg - startDeg > 180 ? 1 : 0;
  return `M ${s.x.toFixed(2)} ${s.y.toFixed(2)} A ${r} ${r} 0 ${large} 1 ${e.x.toFixed(2)} ${e.y.toFixed(2)}`;
}

function wedgePath(
  cx: number,
  cy: number,
  rInner: number,
  rOuter: number,
  startDeg: number,
  endDeg: number,
): string {
  const p1 = polar(cx, cy, rOuter, startDeg);
  const p2 = polar(cx, cy, rOuter, endDeg);
  const p3 = polar(cx, cy, rInner, endDeg);
  const p4 = polar(cx, cy, rInner, startDeg);
  const large = endDeg - startDeg > 180 ? 1 : 0;
  return [
    `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`,
    `A ${rOuter} ${rOuter} 0 ${large} 1 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`,
    `L ${p3.x.toFixed(2)} ${p3.y.toFixed(2)}`,
    `A ${rInner} ${rInner} 0 ${large} 0 ${p4.x.toFixed(2)} ${p4.y.toFixed(2)}`,
    'Z',
  ].join(' ');
}

/** Distinct drawn food silhouette per course, centred at (0,0) and scaled by size. */
function DishGlyph({
  course,
  size,
  fill,
  stroke,
}: {
  course: Course;
  size: number;
  fill: string;
  stroke: string;
}) {
  const s = size;
  switch (course) {
    case 'starter':
      // Tartlet / crostini with scalloped edge
      return (
        <g>
          <circle r={s} fill={fill} stroke={stroke} strokeWidth={1.4} />
          <circle r={s * 0.58} fill="none" stroke={stroke} strokeWidth={1} strokeDasharray="2 2" />
          <circle r={s * 0.22} fill={stroke} opacity={0.6} />
        </g>
      );
    case 'main':
      // Oval roast platter
      return (
        <g>
          <ellipse rx={s * 1.15} ry={s * 0.78} fill={fill} stroke={stroke} strokeWidth={1.6} />
          <ellipse rx={s * 0.72} ry={s * 0.44} fill="none" stroke={stroke} strokeWidth={1} opacity={0.65} />
          <line x1={-s * 0.4} y1={0} x2={s * 0.4} y2={0} stroke={stroke} strokeWidth={1.2} />
        </g>
      );
    case 'side':
      // Gratin bowl with handles
      return (
        <g>
          <rect
            x={-s * 0.95}
            y={-s * 0.65}
            width={s * 1.9}
            height={s * 1.3}
            rx={s * 0.45}
            fill={fill}
            stroke={stroke}
            strokeWidth={1.4}
          />
          <line x1={-s * 1.2} y1={-s * 0.2} x2={-s * 1.2} y2={s * 0.2} stroke={stroke} strokeWidth={1.8} strokeLinecap="round" />
          <line x1={s * 1.2} y1={-s * 0.2} x2={s * 1.2} y2={s * 0.2} stroke={stroke} strokeWidth={1.8} strokeLinecap="round" />
        </g>
      );
    case 'salad':
      // Leafy bowl
      return (
        <g>
          <circle r={s * 0.95} fill={fill} stroke={stroke} strokeWidth={1.4} />
          <path
            d={`M 0 ${-s * 0.55} Q ${s * 0.45} 0 0 ${s * 0.55} Q ${-s * 0.45} 0 0 ${-s * 0.55} Z`}
            fill="none"
            stroke={stroke}
            strokeWidth={1.1}
          />
          <line x1={0} y1={-s * 0.5} x2={0} y2={s * 0.5} stroke={stroke} strokeWidth={1} />
        </g>
      );
    case 'bread':
      // Scored boule loaf
      return (
        <g>
          <circle r={s * 0.92} fill={fill} stroke={stroke} strokeWidth={1.5} />
          <path
            d={`M ${-s * 0.45} ${-s * 0.25} Q 0 ${-s * 0.05} ${s * 0.45} ${-s * 0.25}`}
            fill="none"
            stroke={stroke}
            strokeWidth={1.2}
            strokeLinecap="round"
          />
          <path
            d={`M ${-s * 0.45} ${s * 0.2} Q 0 ${s * 0.4} ${s * 0.45} ${s * 0.2}`}
            fill="none"
            stroke={stroke}
            strokeWidth={1.2}
            strokeLinecap="round"
          />
        </g>
      );
    case 'dessert':
      // Cake slice wedge
      return (
        <g>
          <polygon
            points={`0,${-s * 0.95} ${s * 0.95},${s * 0.72} ${-s * 0.95},${s * 0.72}`}
            fill={fill}
            stroke={stroke}
            strokeWidth={1.4}
            strokeLinejoin="round"
          />
          <circle cx={0} cy={-s * 0.3} r={s * 0.16} fill={stroke} opacity={0.75} />
        </g>
      );
    case 'drink':
      // Carafe / glass from above
      return (
        <g>
          <circle r={s * 0.88} fill={fill} stroke={stroke} strokeWidth={1.5} />
          <circle r={s * 0.44} fill="none" stroke={stroke} strokeWidth={1.1} />
        </g>
      );
  }
}

export function PlateStage({
  coverage,
  dietGroups,
  duplicates,
  dishes,
  lens,
  viewAs,
  currentSub,
  focusId,
  onSelect,
}: PlateStageProps) {
  const colors = useThemeColors();
  const reducedMotion = useReducedMotion();
  const isDark = colors.dark;

  const duplicateIds = useMemo(() => {
    const ids = new Set<string>();
    for (const pair of duplicates) {
      ids.add(pair.dishA.id);
      ids.add(pair.dishB.id);
    }
    return ids;
  }, [duplicates]);

  const zoneSpan = 360 / COURSES.length;

  // Compute dish positions deterministically inside each radial course zone
  const dishLayout = useMemo(() => {
    const positions = new Map<string, { x: number; y: number; r: number; dish: Dish }>();
    COURSES.forEach((course, idx) => {
      const startDeg = idx * zoneSpan;
      const midDeg = startDeg + zoneSpan / 2;
      const courseDishes = dishes.filter((d) => d.course === course);
      const count = courseDishes.length;
      courseDishes.forEach((dish, i) => {
        const size = Math.max(9, Math.min(20, 7 + Math.sqrt(dish.servings) * 2.5));
        // Arrange in 1-2 concentric arcs inside the zone
        const ring = count > 3 ? (i % 2 === 0 ? 116 : 164) : 140;
        const inRingCount = count > 3 ? Math.ceil(count / 2) : count;
        const inRingIdx = count > 3 ? Math.floor(i / 2) : i;
        const spread = Math.min(zoneSpan * 0.62, Math.max(12, inRingCount * 14));
        const offsetDeg =
          inRingCount <= 1 ? 0 : -spread / 2 + (inRingIdx / (inRingCount - 1)) * spread;
        const pt = polar(CX, CY, ring, midDeg + offsetDeg);
        positions.set(dish.id, { x: pt.x, y: pt.y, r: size, dish });
      });
    });
    return positions;
  }, [dishes, zoneSpan]);

  // Palette derived from theme & jade accent
  const linenBg = isDark ? '#141716' : '#f4f1ea';
  const linenLine = isDark ? 'rgba(255,255,255,0.035)' : 'rgba(60,52,40,0.045)';
  const plateRim = isDark ? '#252a28' : '#fbfaf6';
  const plateWell = isDark ? '#1d2220' : '#f6f3ec';
  const plateStroke = isDark ? '#3a4440' : '#d8d2c5';
  const accentFill = colors.accent[8];
  const accentSoft = isDark ? 'rgba(46, 160, 120, 0.22)' : 'rgba(20, 128, 92, 0.14)';
  const warnColor = colors.warn;
  const badColor = colors.bad;
  const mutedStroke = isDark ? '#4a5550' : '#c6bfb0';
  const inkText = colors.text;
  const mutedText = colors.muted;
  const coolFridge = isDark ? '#5b9bd5' : '#2b6cb0';

  const overallPct = useMemo(() => {
    if (coverage.length === 0) return 0;
    const avg = coverage.reduce((s, c) => s + Math.min(c.ratio, 1), 0) / coverage.length;
    return Math.round(avg * 100);
  }, [coverage]);

  return (
    <div className="relative flex h-full w-full items-center justify-center overflow-hidden select-none">
      <svg
        viewBox="0 0 800 720"
        className="h-full max-h-[760px] w-full max-w-[840px]"
        role="img"
        aria-label="Potluck ceramic dinner plate showing course coverage rings, dish portions, and dietary rim tokens"
        onClick={(e) => {
          if (e.target === e.currentTarget) onSelect(null);
        }}
      >
        <defs>
          {/* Subtle woven linen pattern */}
          <pattern id="linen-weave" width="16" height="16" patternUnits="userSpaceOnUse">
            <rect width="16" height="16" fill={linenBg} />
            <path d="M 0 4 H 16 M 0 12 H 16 M 4 0 V 16 M 12 0 V 16" stroke={linenLine} strokeWidth="1" />
          </pattern>
          {/* Ceramic glaze radial highlight */}
          <radialGradient id="ceramic-glaze" cx="38%" cy="32%" r="65%">
            <stop offset="0%" stopColor={isDark ? '#343d39' : '#ffffff'} stopOpacity={isDark ? 0.55 : 0.85} />
            <stop offset="55%" stopColor={plateWell} stopOpacity={0.2} />
            <stop offset="100%" stopColor={isDark ? '#111514' : '#ded7c8'} stopOpacity={0.35} />
          </radialGradient>
          {/* Soft plate drop shadow */}
          <filter id="plate-shadow" x="-15%" y="-15%" width="130%" height="130%">
            <feDropShadow dx="0" dy="14" stdDeviation="16" floodColor="#000000" floodOpacity={isDark ? 0.55 : 0.16} />
          </filter>
        </defs>

        {/* Linen tablecloth background */}
        <rect x="0" y="0" width="800" height="720" fill="url(#linen-weave)" />

        {/* Ceramic dinner plate base */}
        <g filter="url(#plate-shadow)">
          <circle cx={CX} cy={CY} r={PLATE_R} fill={plateRim} stroke={plateStroke} strokeWidth={2} />
        </g>
        <circle cx={CX} cy={CY} r={RIM_INNER_R} fill={plateWell} stroke={plateStroke} strokeWidth={1.2} />
        <circle cx={CX} cy={CY} r={WELL_R} fill="url(#ceramic-glaze)" />

        {/* 7 Radial Course Zones */}
        {coverage.map((c, idx) => {
          const startDeg = idx * zoneSpan;
          const endDeg = startDeg + zoneSpan;
          const midDeg = startDeg + zoneSpan / 2;
          const isFocused = focusId === `course:${c.course}`;
          const dimmed =
            (lens === 'duplicates' && !duplicates.some((p) => p.course === c.course)) ||
            (lens === 'diets' && c.course !== 'main' && c.course !== 'side');

          const zoneFill = isFocused
            ? accentSoft
            : c.overCovered
              ? isDark
                ? 'rgba(217, 155, 58, 0.10)'
                : 'rgba(217, 155, 58, 0.08)'
              : 'transparent';

          // Meniscus ring arc: fills proportionally from 0 to 130% across the zone's angular span
          const padDeg = 3.5;
          const arcSpan = zoneSpan - padDeg * 2;
          const fillFraction = Math.min(c.displayRatio, MAX_DISPLAY_COVERAGE) / MAX_DISPLAY_COVERAGE;
          const fillEndDeg = startDeg + padDeg + arcSpan * fillFraction;
          const notchDeg = startDeg + padDeg + arcSpan * (1 / MAX_DISPLAY_COVERAGE);
          const notchIn = polar(CX, CY, RING_R - 6, notchDeg);
          const notchOut = polar(CX, CY, RING_R + 6, notchDeg);

          const ringColor = c.overCovered
            ? warnColor
            : c.ratio < 0.7
              ? badColor
              : accentFill;

          const labelPt = polar(CX, CY, WELL_R - 20, midDeg);
          const pctPt = polar(CX, CY, INNER_HUB_R + 28, midDeg);

          return (
            <g
              key={c.course}
              data-testid={`plate-zone-${c.course}`}
              style={{
                opacity: dimmed ? 0.32 : 1,
                transition: reducedMotion ? 'none' : 'opacity 220ms ease',
                cursor: 'pointer',
              }}
              onClick={() => onSelect(isFocused ? null : `course:${c.course}`)}
            >
              {/* Zone wedge */}
              <path
                d={wedgePath(CX, CY, INNER_HUB_R, WELL_R, startDeg, endDeg)}
                fill={zoneFill}
                stroke={plateStroke}
                strokeWidth={0.9}
              />

              {/* Meniscus track */}
              <path
                d={arcPath(CX, CY, RING_R, startDeg + padDeg, endDeg - padDeg)}
                fill="none"
                stroke={mutedStroke}
                strokeWidth={6}
                strokeLinecap="round"
                opacity={0.35}
              />

              {/* Meniscus fill */}
              {fillFraction > 0.01 && (
                <path
                  d={arcPath(CX, CY, RING_R, startDeg + padDeg, fillEndDeg)}
                  fill="none"
                  stroke={ringColor}
                  strokeWidth={6}
                  strokeLinecap="round"
                />
              )}

              {/* 100% notch tick */}
              <line
                x1={notchIn.x}
                y1={notchIn.y}
                x2={notchOut.x}
                y2={notchOut.y}
                stroke={inkText}
                strokeWidth={1.6}
                opacity={0.75}
              />

              {/* Course label */}
              <text
                x={labelPt.x}
                y={labelPt.y}
                textAnchor="middle"
                dominantBaseline="central"
                fill={mutedText}
                fontSize="11"
                fontWeight="600"
                letterSpacing="0.06em"
                style={{ textTransform: 'uppercase' }}
              >
                {COURSE_LABELS[c.course]}
              </text>

              {/* Coverage % */}
              <text
                x={pctPt.x}
                y={pctPt.y}
                textAnchor="middle"
                dominantBaseline="central"
                fill={ringColor}
                fontSize="11"
                fontWeight="700"
                fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
              >
                {c.displayPct}%
              </text>
            </g>
          );
        })}

        {/* Duplicate stitched seams */}
        {duplicates.map((pair) => {
          const a = dishLayout.get(pair.dishA.id);
          const b = dishLayout.get(pair.dishB.id);
          if (!a || !b) return null;
          return (
            <line
              key={`${pair.dishA.id}-${pair.dishB.id}`}
              x1={a.x}
              y1={a.y}
              x2={b.x}
              y2={b.y}
              stroke={badColor}
              strokeWidth={lens === 'duplicates' ? 2.4 : 1.4}
              strokeDasharray="4 3"
              opacity={lens === 'duplicates' ? 0.95 : 0.65}
            />
          );
        })}

        {/* Drawn Dish Shapes */}
        {dishes.map((dish) => {
          const pos = dishLayout.get(dish.id);
          if (!pos) return null;
          const isFocused = focusId === `dish:${dish.id}`;
          const isDup = duplicateIds.has(dish.id);
          const isMine = dish.bringerSub === currentSub;

          let fill = isDark ? '#2c3a35' : '#e6f2ec';
          let stroke = accentFill;
          let opacity = 1;

          if (lens === 'logistics') {
            if (dish.needsHeat) {
              fill = isDark ? 'rgba(217, 155, 58, 0.28)' : 'rgba(217, 155, 58, 0.22)';
              stroke = warnColor;
            } else if (dish.needsFridge) {
              fill = isDark ? 'rgba(91, 155, 213, 0.28)' : 'rgba(43, 108, 176, 0.18)';
              stroke = coolFridge;
            } else {
              opacity = 0.28;
            }
          } else if (lens === 'duplicates') {
            if (isDup) {
              fill = isDark ? 'rgba(217, 83, 79, 0.28)' : 'rgba(200, 60, 55, 0.16)';
              stroke = badColor;
            } else {
              opacity = 0.22;
            }
          } else if (lens === 'diets') {
            const hasDiet = dish.diets !== 'none' && dish.diets.trim().length > 0;
            if (!hasDiet || (dish.course !== 'main' && dish.course !== 'side')) {
              opacity = 0.28;
            }
          } else if (lens === 'bringers' || viewAs === 'guest') {
            if (isMine) {
              fill = accentFill;
              stroke = isDark ? '#ffffff' : '#0f2920';
            } else if (viewAs === 'guest') {
              opacity = 0.48;
            }
          }

          if (isFocused) {
            stroke = inkText;
            opacity = 1;
          }

          return (
            <g
              key={dish.id}
              data-testid={`plate-dish-${dish.id}`}
              transform={`translate(${pos.x.toFixed(1)}, ${pos.y.toFixed(1)})`}
              style={{
                opacity,
                cursor: 'pointer',
                transition: reducedMotion ? 'none' : 'opacity 200ms ease',
              }}
              onClick={(e) => {
                e.stopPropagation();
                onSelect(isFocused ? null : `dish:${dish.id}`);
              }}
            >
              <title>
                {dish.name} ({dish.servings} servings · {dish.bringerName})
              </title>
              {isFocused && (
                <circle r={pos.r + 5} fill="none" stroke={accentFill} strokeWidth={2} strokeDasharray="3 2" />
              )}
              <DishGlyph course={dish.course} size={pos.r} fill={fill} stroke={stroke} />
              {lens === 'bringers' && (
                <text
                  y={1}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill={isMine ? '#ffffff' : inkText}
                  fontSize="8.5"
                  fontWeight="700"
                >
                  {dish.bringerName
                    .split(' ')
                    .map((w) => w[0])
                    .join('')
                    .slice(0, 2)}
                </text>
              )}
            </g>
          );
        })}

        {/* Diet Group Tokens on the Outer Ceramic Rim */}
        {dietGroups.map((g, idx) => {
          const angle = -135 + (idx / Math.max(1, dietGroups.length - 1)) * 270;
          const pt = polar(CX, CY, (PLATE_R + RIM_INNER_R) / 2, angle);
          const isFocused = focusId === `diet:${g.diet}`;
          const dimmed = lens === 'logistics' || lens === 'duplicates';
          return (
            <g
              key={g.diet}
              data-testid={`plate-diet-${g.diet}`}
              transform={`translate(${pt.x.toFixed(1)}, ${pt.y.toFixed(1)})`}
              style={{
                opacity: dimmed ? 0.35 : 1,
                cursor: 'pointer',
                transition: reducedMotion ? 'none' : 'opacity 200ms ease',
              }}
              onClick={(e) => {
                e.stopPropagation();
                onSelect(isFocused ? null : `diet:${g.diet}`);
              }}
            >
              <title>
                {g.label}: {g.expectedGuests} expected · {g.hasSafeMain ? 'Safe main covered' : 'No safe main'}
              </title>
              <circle
                r={21}
                fill={g.covered ? accentFill : isDark ? '#1e2422' : '#f7f4ec'}
                stroke={g.covered ? accentFill : badColor}
                strokeWidth={isFocused ? 2.6 : g.covered ? 1.5 : 1.8}
                strokeDasharray={g.covered ? undefined : '4 3'}
              />
              <text
                y={-3}
                textAnchor="middle"
                dominantBaseline="central"
                fill={g.covered ? '#ffffff' : badColor}
                fontSize="8.5"
                fontWeight="700"
              >
                {g.label.slice(0, 5).toUpperCase()}
              </text>
              <text
                y={8}
                textAnchor="middle"
                dominantBaseline="central"
                fill={g.covered ? 'rgba(255,255,255,0.9)' : mutedText}
                fontSize="9"
                fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                fontWeight="600"
              >
                {g.expectedGuests}
              </text>
            </g>
          );
        })}

        {/* Centre Ceramic Hub */}
        <g>
          <circle cx={CX} cy={CY} r={INNER_HUB_R} fill={plateRim} stroke={plateStroke} strokeWidth={1.5} />
          <text
            x={CX}
            y={CY - 7}
            textAnchor="middle"
            dominantBaseline="central"
            fill={inkText}
            fontSize="18"
            fontWeight="700"
            fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
          >
            {overallPct}%
          </text>
          <text
            x={CX}
            y={CY + 11}
            textAnchor="middle"
            dominantBaseline="central"
            fill={mutedText}
            fontSize="9"
            fontWeight="600"
            letterSpacing="0.06em"
          >
            BALANCED
          </text>
        </g>
      </svg>
    </div>
  );
}
