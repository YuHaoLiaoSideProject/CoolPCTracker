// web/src/lib/perGb.ts — api/per_gb.json 解析與圖表資料轉換（純函數）
import { ParseError } from "@/composables/useItems"
import { buildChartOptions } from "@/lib/priceTrend"
import type { DeepPartial, LineData, Time, TimeChartOptions } from "@/lib/lightweight-charts"
import type { PerGbCategory, PerGbData, PerGbPoint, PerGbSeries } from "@/types/perGb"

export const PER_GB_COLORS = ["#1f6feb", "#f59e0b", "#10b981", "#8b5cf6", "#ef4444"]

export function seriesColor(index: number): string {
  return PER_GB_COLORS[index % PER_GB_COLORS.length]!
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v)
}

function parsePoints(raw: unknown, where: string): PerGbPoint[] {
  if (!Array.isArray(raw)) throw new ParseError(`${where}.points 應為陣列`)
  return raw.map((p: unknown, i: number): PerGbPoint => {
    if (!Array.isArray(p) || p.length < 2 || typeof p[0] !== "string" || typeof p[1] !== "number" || !Number.isFinite(p[1])) {
      throw new ParseError(`${where}.points[${i}] 應為 [日期, 數值]`)
    }
    return { d: p[0], v: p[1] }
  })
}

function parseSeries(raw: unknown, where: string): PerGbSeries {
  if (!isRecord(raw)) throw new ParseError(`${where} 非 object`)
  if (typeof raw.id !== "string" || raw.id === "") throw new ParseError(`${where}.id 缺失`)
  if (typeof raw.label !== "string") throw new ParseError(`${where}.label 缺失`)
  return { id: raw.id, label: raw.label, points: parsePoints(raw.points, where) }
}

function parseCategory(raw: unknown, i: number): PerGbCategory {
  const where = `categories[${i}]`
  if (!isRecord(raw)) throw new ParseError(`${where} 非 object`)
  if (typeof raw.id !== "string" || raw.id === "") throw new ParseError(`${where}.id 缺失`)
  if (typeof raw.label !== "string") throw new ParseError(`${where}.label 缺失`)
  if (!Array.isArray(raw.series)) throw new ParseError(`${where}.series 應為陣列`)
  return {
    id: raw.id,
    label: raw.label,
    series: raw.series.map((s: unknown, j: number) => parseSeries(s, `${where}.series[${j}]`)),
  }
}

export function parsePerGb(raw: unknown): PerGbData {
  if (!isRecord(raw)) throw new ParseError("per_gb.json 應為 object")
  if (!Array.isArray(raw.categories)) throw new ParseError("per_gb.json categories 應為陣列")
  return {
    crawledAt: typeof raw.crawled_at === "string" ? raw.crawled_at : null,
    unit: typeof raw.unit === "string" ? raw.unit : "TWD/GB",
    categories: raw.categories.map(parseCategory),
  }
}

export function buildPerGbSeriesData(points: PerGbPoint[]): LineData<Time>[] {
  return points.map((p) => ({ time: p.d, value: p.v }))
}

export function formatPerGb(value: number): string {
  return value.toFixed(2)
}

/** 多線走勢圖選項：沿用主圖樣式，價格軸改為小數 2 位（HDD 每 GB ~1.8 需精度） */
export function buildPerGbChartOptions(size: { width: number; height: number }): DeepPartial<TimeChartOptions> {
  const opts = buildChartOptions(size)
  opts.localization = {
    ...opts.localization,
    locale: "zh-TW",
    dateFormat: "MM-dd",
    priceFormatter: (p: number) => `$${p.toFixed(2)}`,
  }
  return opts
}
