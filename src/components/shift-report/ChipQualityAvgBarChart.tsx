"use client";

import { useMemo, useState, type ReactElement } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  ReferenceArea,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type LabelProps,
} from "recharts";
import { BarChart2, Calendar, RotateCcw } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { cn, formatDateDisplay, formatNumber } from "@/lib/utils";
import {
  AVG_BAR_METRICS,
  CHIPPER_CHART_COLORS,
  CHIPPER_LABEL_MAP,
  CHIPPER_OPTIONS,
  type AvgBarMetricKey,
  type AvgBarMetricTarget,
  type ChipperTypeValue,
} from "@/modules/shift-reports/shift-report.constants";
import type { ChipperAverageSummaryDTO } from "@/modules/shift-reports/shift-report.types";

interface ChipQualityAvgBarChartProps {
  data: ChipperAverageSummaryDTO[];
  dateFrom?: string;
  dateTo?: string;
  shift?: string;
  search?: string;
  loading?: boolean;
}

interface AvgBarChartRow {
  key: AvgBarMetricKey;
  label: string;
  target?: AvgBarMetricTarget;
  HHQ_16: number | null;
  CAMURA_1: number | null;
  CAMURA_2: number | null;
}

interface TooltipEntry {
  payload?: AvgBarChartRow;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: TooltipEntry[];
  countsByChipper: Record<ChipperTypeValue, number>;
  visibleChippers: readonly (typeof CHIPPER_OPTIONS)[number][];
}

interface TargetLineShapeProps {
  x?: number;
  y?: number;
  width?: number;
  height?: number;
}

const Y_AXIS_TICKS = [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100];
const TARGET_PINK = "#DB2777";
const PASS_GREEN = "#15803D";
const FAIL_RED = "#DC2626";

function isMeetingTarget(value: number, target: AvgBarMetricTarget): boolean {
  return target.operator === "<"
    ? value < target.threshold
    : value > target.threshold;
}

function getNumericCoord(
  primary: number | string | undefined,
  fallback: number | undefined,
): number | null {
  if (typeof primary === "number" && Number.isFinite(primary)) return primary;
  if (typeof primary === "string") {
    const parsed = Number(primary);
    if (Number.isFinite(parsed)) return parsed;
  }
  if (typeof fallback === "number" && Number.isFinite(fallback)) return fallback;
  return null;
}

function formatFilterPeriodLabel(
  dateFrom?: string,
  dateTo?: string,
  shift?: string,
  search?: string,
): string {
  const parts: string[] = [];

  if (dateFrom && dateTo) {
    parts.push(`${formatDateDisplay(dateFrom)} – ${formatDateDisplay(dateTo)}`);
  } else if (dateFrom) {
    parts.push(`Mulai ${formatDateDisplay(dateFrom)}`);
  } else if (dateTo) {
    parts.push(`Sampai ${formatDateDisplay(dateTo)}`);
  } else {
    parts.push("Semua Tanggal");
  }

  if (shift && shift !== "ALL") {
    parts.push(`Shift ${shift}`);
  }

  if (search && search.trim()) {
    parts.push(`"${search.trim()}"`);
  }

  return parts.join(" · ");
}

function renderBarValueLabel(props: LabelProps): ReactElement | null {
  const { value, index, x, y, width, viewBox } = props;

  if (typeof value !== "number" || !Number.isFinite(value)) {
    return null;
  }

  const cartesianBox =
    viewBox && "x" in viewBox && "y" in viewBox && "width" in viewBox
      ? viewBox
      : undefined;

  const numX = getNumericCoord(x, cartesianBox?.x);
  const numY = getNumericCoord(y, cartesianBox?.y);
  const numWidth = getNumericCoord(width, cartesianBox?.width);

  if (numX === null || numY === null || numWidth === null) {
    return null;
  }

  const centerX = numX + numWidth / 2;
  const textY = Math.max(18, numY - 6);
  const metric = typeof index === "number" ? AVG_BAR_METRICS[index] : undefined;
  const target = metric?.target;

  let triangleElement: ReactElement | null = null;
  if (target) {
    const passed = isMeetingTarget(value, target);
    const fill = passed ? PASS_GREEN : FAIL_RED;
    const pointsUp =
      target.operator === ">" ? passed : !passed;
    const tipY = textY - 12;

    if (pointsUp) {
      triangleElement = (
        <polygon
          points={`${centerX},${tipY - 6} ${centerX - 4},${tipY} ${centerX + 4},${tipY}`}
          fill={fill}
          stroke="#FFFFFF"
          strokeWidth={0.8}
        />
      );
    } else {
      triangleElement = (
        <polygon
          points={`${centerX - 4},${tipY - 6} ${centerX + 4},${tipY - 6} ${centerX},${tipY}`}
          fill={fill}
          stroke="#FFFFFF"
          strokeWidth={0.8}
        />
      );
    }
  }

  return (
    <g pointerEvents="none">
      {triangleElement}
      <text
        x={centerX}
        y={textY}
        textAnchor="middle"
        fill="#0F172A"
        fontSize={10}
        fontWeight={600}
        paintOrder="stroke"
        stroke="#FFFFFF"
        strokeWidth={3}
        strokeLinejoin="round"
        style={{ fontVariantNumeric: "tabular-nums" }}
      >
        {value.toFixed(1)}
      </text>
    </g>
  );
}

function renderTargetLineShape(
  props: TargetLineShapeProps,
  badgeLabel: string,
): ReactElement<SVGElement> {
  const { x, y, width } = props;

  if (
    typeof x !== "number" ||
    typeof y !== "number" ||
    typeof width !== "number" ||
    !Number.isFinite(x) ||
    !Number.isFinite(y) ||
    !Number.isFinite(width)
  ) {
    return <g />;
  }

  const lineStartX = x + width * 0.05;
  const lineEndX = x + width * 0.95;
  const pillWidth = Math.max(54, badgeLabel.length * 6.2 + 12);
  const pillHeight = 17;
  const pillX = lineEndX + 3;
  const pillY = y - pillHeight / 2;

  return (
    <g pointerEvents="none">
      {/* Subtle white halo so dashed target line stays legible across colored bars */}
      <line
        x1={lineStartX}
        y1={y}
        x2={lineEndX}
        y2={y}
        stroke="#FFFFFF"
        strokeWidth={4}
        strokeOpacity={0.9}
      />
      <line
        x1={lineStartX}
        y1={y}
        x2={lineEndX}
        y2={y}
        stroke={TARGET_PINK}
        strokeWidth={2}
        strokeDasharray="6 4"
      />
      <rect
        x={pillX}
        y={pillY}
        width={pillWidth}
        height={pillHeight}
        rx={8.5}
        fill={TARGET_PINK}
        stroke="#FFFFFF"
        strokeWidth={1.25}
      />
      <text
        x={pillX + pillWidth / 2}
        y={y + 3.2}
        textAnchor="middle"
        fill="#FFFFFF"
        fontSize={9.5}
        fontWeight={700}
      >
        {badgeLabel}
      </text>
    </g>
  );
}

function AvgBarTooltipContent({
  active,
  payload,
  countsByChipper,
  visibleChippers,
}: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) {
    return null;
  }

  const row = payload[0]?.payload;
  if (!row) return null;

  return (
    <div className="min-w-56 rounded border border-border bg-surface p-3 text-xs shadow-md">
      <div className="mb-2 flex items-center justify-between gap-3 border-b border-border pb-1.5">
        <p className="font-semibold text-foreground">{row.label}</p>
        {row.target ? (
          <span className="rounded-full bg-[#DB2777]/10 px-2 py-0.5 text-[10px] font-semibold text-[#BE185D]">
            Target {row.target.badgeLabel}
          </span>
        ) : null}
      </div>

      <div className="space-y-1.5">
        {visibleChippers.map((chipper) => {
          const val = row[chipper.value];
          const count = countsByChipper[chipper.value] ?? 0;
          const targetPassed =
            row.target && val !== null ? isMeetingTarget(val, row.target) : null;

          return (
            <div
              key={chipper.value}
              className="flex items-center justify-between gap-4"
            >
              <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                <span
                  className="inline-block size-2.5 rounded-xs shrink-0"
                  style={{ backgroundColor: CHIPPER_CHART_COLORS[chipper.value] }}
                />
                <span className="font-medium text-foreground">
                  {chipper.label}
                </span>
                <span className="text-[11px] text-muted-foreground tabular-nums">
                  (n={count})
                </span>
              </span>

              <span className="inline-flex items-center gap-1.5 font-mono font-semibold text-foreground tabular-nums">
                <span>{val !== null ? `${formatNumber(val, 2)}%` : "—"}</span>
                {targetPassed !== null ? (
                  <span
                    className={cn(
                      "rounded px-1 py-0.5 text-[10px] font-sans font-semibold",
                      targetPassed
                        ? "bg-success-bg text-success"
                        : "bg-danger-bg text-danger",
                    )}
                  >
                    {targetPassed ? "OK" : "Alert"}
                  </span>
                ) : null}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function ChipQualityAvgBarChart({
  data,
  dateFrom,
  dateTo,
  shift,
  search,
  loading = false,
}: ChipQualityAvgBarChartProps) {
  const [focusedChipper, setFocusedChipper] = useState<ChipperTypeValue | null>(
    null,
  );

  const summaryByChipper = useMemo(() => {
    const map = new Map<ChipperTypeValue, ChipperAverageSummaryDTO>();
    for (const item of data) {
      map.set(item.chipperType, item);
    }
    return map;
  }, [data]);

  const countsByChipper = useMemo<Record<ChipperTypeValue, number>>(
    () => ({
      HHQ_16: summaryByChipper.get("HHQ_16")?.count ?? 0,
      CAMURA_1: summaryByChipper.get("CAMURA_1")?.count ?? 0,
      CAMURA_2: summaryByChipper.get("CAMURA_2")?.count ?? 0,
    }),
    [summaryByChipper],
  );

  const visibleChippers = useMemo(
    () =>
      focusedChipper
        ? CHIPPER_OPTIONS.filter((chipper) => chipper.value === focusedChipper)
        : CHIPPER_OPTIONS,
    [focusedChipper],
  );

  const totalInspections =
    countsByChipper.HHQ_16 +
    countsByChipper.CAMURA_1 +
    countsByChipper.CAMURA_2;

  const visibleInspections = focusedChipper
    ? countsByChipper[focusedChipper]
    : totalInspections;

  function handleToggleChipper(chipperType: ChipperTypeValue) {
    setFocusedChipper((prev) => (prev === chipperType ? null : chipperType));
  }

  const chartRows = useMemo<AvgBarChartRow[]>(() => {
    return AVG_BAR_METRICS.map((metric) => ({
      key: metric.key,
      label: metric.label,
      target: metric.target,
      HHQ_16: summaryByChipper.get("HHQ_16")?.[metric.key] ?? null,
      CAMURA_1: summaryByChipper.get("CAMURA_1")?.[metric.key] ?? null,
      CAMURA_2: summaryByChipper.get("CAMURA_2")?.[metric.key] ?? null,
    }));
  }, [summaryByChipper]);

  const targetMetrics = useMemo(
    () =>
      AVG_BAR_METRICS.filter(
        (
          metric,
        ): metric is (typeof AVG_BAR_METRICS)[number] & {
          target: AvgBarMetricTarget;
        } => Boolean(metric.target),
      ),
    [],
  );

  const periodLabel = formatFilterPeriodLabel(dateFrom, dateTo, shift, search);

  return (
    <section
      aria-labelledby="avg-bar-chart-heading"
      className="rounded-lg border border-border bg-surface p-4 sm:p-5 shadow-xs"
    >
      {/* Header */}
      <div className="mb-4 flex flex-col gap-2 border-b border-border pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2
            id="avg-bar-chart-heading"
            className="text-base font-semibold text-foreground flex items-center gap-2"
          >
            <BarChart2 className="size-4 text-primary" aria-hidden="true" />
            <span>Grafik Rata-Rata Chip Quality (Perbandingan 3 Chipper)</span>
          </h2>
          <p className="text-xs text-muted-foreground">
            Rata-rata persentase seluruh laporan untuk HHQ 16, Camura 1, dan
            Camura 2 berdasarkan filter tanggal, shift, dan pencarian aktif.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="neutral" className="gap-1.5 font-normal">
            <Calendar className="size-3 text-primary" aria-hidden="true" />
            <span>{periodLabel}</span>
          </Badge>
          <Badge variant="primary">
            <span className="tabular-nums">
              {focusedChipper
                ? `${CHIPPER_LABEL_MAP[focusedChipper]}: ${visibleInspections} Inspeksi`
                : `Total ${totalInspections} Inspeksi`}
            </span>
          </Badge>
        </div>
      </div>

      {/* Legend & Target Strip */}
      <div className="mb-4 flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
        {/* Interactive Chipper Legend Filter */}
        <div
          role="group"
          className="flex flex-wrap items-center gap-2"
          aria-label="Filter tampilan grafik berdasarkan chipper"
        >
          {CHIPPER_OPTIONS.map((chipper) => {
            const count = countsByChipper[chipper.value];
            const chipperColor = CHIPPER_CHART_COLORS[chipper.value];
            const isFocused = focusedChipper === chipper.value;
            const isDimmed = focusedChipper !== null && !isFocused;

            return (
              <button
                key={chipper.value}
                type="button"
                onClick={() => handleToggleChipper(chipper.value)}
                aria-pressed={isFocused}
                title={
                  isFocused
                    ? "Klik lagi untuk menampilkan semua chipper"
                    : `Tampilkan hanya grafik ${chipper.label}`
                }
                style={
                  isFocused
                    ? {
                        borderColor: chipperColor,
                        backgroundColor: `${chipperColor}12`,
                      }
                    : undefined
                }
                className={cn(
                  "inline-flex min-h-8 items-center gap-2 rounded border px-2.5 py-1 text-xs transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1",
                  isFocused
                    ? "font-semibold text-foreground shadow-2xs"
                    : isDimmed
                      ? "border-border bg-background/50 text-muted-foreground opacity-50 hover:opacity-85 hover:border-border-strong/50"
                      : "border-border bg-surface text-foreground hover:border-border-strong/60 hover:bg-surface-muted/60",
                )}
              >
                <span
                  className="inline-block size-2.5 rounded-xs shrink-0"
                  style={{ backgroundColor: chipperColor }}
                  aria-hidden="true"
                />
                <span>{chipper.label}</span>
                <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
                  (n={count})
                </span>
              </button>
            );
          })}

          {focusedChipper !== null ? (
            <button
              type="button"
              onClick={() => setFocusedChipper(null)}
              className="inline-flex min-h-8 items-center gap-1 rounded border border-border bg-surface px-2.5 py-1 text-xs font-medium text-muted-foreground hover:bg-surface-muted hover:text-foreground transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1"
            >
              <RotateCcw className="size-3" aria-hidden="true" />
              <span>Semua</span>
            </button>
          ) : null}
        </div>

        {/* Target Pills + Status Indicator Key */}
        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          {targetMetrics.map((metric) => (
            <span
              key={metric.key}
              className="inline-flex items-center rounded-full border border-[#DB2777]/30 bg-[#DB2777]/10 px-2.5 py-0.5 font-semibold text-[#BE185D] tabular-nums"
            >
              {metric.target.badgeLabel}
            </span>
          ))}
          <span className="inline-flex items-center gap-1 rounded border border-border bg-background/60 px-2 py-0.5 text-muted-foreground">
            <span className="text-[#15803D]" aria-hidden="true">
              ▲/▼
            </span>
            <span>Sesuai Target</span>
            <span className="mx-0.5 text-border-strong">&middot;</span>
            <span className="text-[#DC2626]" aria-hidden="true">
              ▲/▼
            </span>
            <span>Di Luar Target</span>
          </span>
        </div>
      </div>

      {/* Chart Canvas */}
      {loading ? (
        <div
          className="h-[380px] sm:h-[420px] rounded border border-border bg-surface-muted/40 p-4 animate-pulse"
          aria-busy="true"
          aria-label="Memuat grafik rata-rata chip quality"
        />
      ) : visibleInspections === 0 ? (
        <div className="flex h-72 flex-col items-center justify-center rounded border border-dashed border-border bg-background/60 px-6 py-10 text-center">
          <BarChart2
            className="mb-3 size-9 text-muted-foreground"
            aria-hidden="true"
          />
          <p className="text-sm font-semibold text-foreground">
            {focusedChipper && totalInspections > 0
              ? `Tidak Ada Data untuk ${CHIPPER_LABEL_MAP[focusedChipper]} pada Periode Ini`
              : "Tidak Ada Data Rata-Rata untuk Periode Ini"}
          </p>
          <p className="mt-1 max-w-md text-xs text-muted-foreground">
            {focusedChipper && totalInspections > 0
              ? "Pilih chipper lain atau tampilkan semua chipper untuk melihat perbandingan rata-rata yang tersedia."
              : "Ubah rentang tanggal, shift, atau kata kunci pencarian pada panel filter di atas untuk melihat perbandingan rata-rata kualitas chip."}
          </p>
          {focusedChipper && totalInspections > 0 ? (
            <div className="mt-4">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setFocusedChipper(null)}
              >
                <RotateCcw className="size-3.5" aria-hidden="true" />
                <span>Tampilkan Semua Chipper</span>
              </Button>
            </div>
          ) : null}
        </div>
      ) : (
        <div className="rounded border border-border bg-background/40 p-2 sm:p-4">
          <div className="w-full overflow-x-auto pb-1">
            <div className="h-[380px] sm:h-[430px] min-w-[760px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={chartRows}
                  margin={{ top: 38, right: 76, left: 10, bottom: 8 }}
                  barGap={4}
                  barCategoryGap="20%"
                >
                  <CartesianGrid
                    stroke="#E2E8F0"
                    strokeDasharray="3 3"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="label"
                    interval={0}
                    tick={{ fontSize: 11, fill: "#334155", fontWeight: 500 }}
                    tickLine={false}
                    axisLine={{ stroke: "#CBD5E1" }}
                  />
                  <YAxis
                    domain={[0, 100]}
                    ticks={Y_AXIS_TICKS}
                    tick={{ fontSize: 11, fill: "#475569" }}
                    tickLine={false}
                    axisLine={{ stroke: "#CBD5E1" }}
                    width={52}
                    label={{
                      value: "Percentage (%)",
                      angle: -90,
                      position: "insideLeft",
                      offset: 8,
                      style: {
                        textAnchor: "middle",
                        fontSize: 12,
                        fontWeight: 600,
                        fill: "#334155",
                      },
                    }}
                  />
                  <Tooltip
                    cursor={{ fill: "#F1F5F9", fillOpacity: 0.65 }}
                    content={
                      <AvgBarTooltipContent
                        countsByChipper={countsByChipper}
                        visibleChippers={visibleChippers}
                      />
                    }
                  />

                  {visibleChippers.map((chipper) => (
                    <Bar
                      key={chipper.value}
                      dataKey={chipper.value}
                      name={chipper.label}
                      fill={CHIPPER_CHART_COLORS[chipper.value]}
                      radius={[3, 3, 0, 0]}
                      maxBarSize={focusedChipper ? 44 : 28}
                      isAnimationActive={false}
                    >
                      <LabelList
                        dataKey={chipper.value}
                        content={renderBarValueLabel}
                      />
                    </Bar>
                  ))}

                  {targetMetrics.map((metric) => (
                    <ReferenceArea
                      key={metric.key}
                      x1={metric.label}
                      x2={metric.label}
                      y1={metric.target.threshold}
                      y2={metric.target.threshold}
                      ifOverflow="visible"
                      zIndex={600}
                      shape={(shapeProps: TargetLineShapeProps) =>
                        renderTargetLineShape(
                          shapeProps,
                          metric.target.badgeLabel,
                        )
                      }
                    />
                  ))}
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
