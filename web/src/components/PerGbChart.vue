<script setup lang="ts">
// 多線每 GB 平均價格走勢圖（lightweight-charts v5）；純 props → 渲染。
import { computed, onMounted, onUnmounted, ref, watch } from "vue"
import { createChart, LineSeries } from "@/lib/lightweight-charts"
import type { IChartApi, ISeriesApi, LineData, MouseEventParams, Time } from "@/lib/lightweight-charts"
import type { PerGbSeries } from "@/types/perGb"
import {
  buildPerGbChartOptions,
  buildPerGbSeriesData,
  formatPerGb,
  seriesColor,
} from "@/lib/perGb"
import { computeTooltipPosition, formatChartDate } from "@/lib/priceTrend"

const props = defineProps<{ series: PerGbSeries[] }>()

const CHART_HEIGHT = 320

interface TooltipRow {
  label: string
  color: string
  value: string
}

interface TooltipState {
  date: string
  rows: TooltipRow[]
  left: number
  top: number
}

const el = ref<HTMLDivElement | null>(null)
const tooltipEl = ref<HTMLDivElement | null>(null)
const tooltip = ref<TooltipState | null>(null)

let chart: IChartApi | null = null
let seriesApis: { api: ISeriesApi<"Line", Time>; def: PerGbSeries; color: string }[] = []
let observer: ResizeObserver | null = null

const tooltipStyle = computed(() => {
  const t = tooltip.value
  return t ? { left: `${t.left}px`, top: `${t.top}px` } : {}
})

function clearSeries(): void {
  if (!chart) return
  for (const item of seriesApis) chart.removeSeries(item.api)
  seriesApis = []
}

function addSeries(): void {
  if (!chart) return
  clearSeries()
  props.series.forEach((def, i) => {
    const color = seriesColor(i)
    const api = chart!.addSeries(LineSeries, {
      color,
      lineWidth: 2,
      priceLineVisible: false,
      lastValueVisible: false,
    })
    api.setData(buildPerGbSeriesData(def.points))
    seriesApis.push({ api, def, color })
  })
}

function onCrosshairMove(param: MouseEventParams<Time>): void {
  if (!param.point || param.time == null) {
    tooltip.value = null
    return
  }
  const rows: TooltipRow[] = []
  for (const { api, def, color } of seriesApis) {
    const data = param.seriesData.get(api) as LineData<Time> | undefined
    if (data?.value == null) continue
    rows.push({ label: def.label, color, value: formatPerGb(data.value) })
  }
  if (!rows.length) {
    tooltip.value = null
    return
  }
  const height = tooltipEl.value?.offsetHeight || 32 + rows.length * 18
  const pos = computeTooltipPosition(
    { x: param.point.x, y: param.point.y },
    { width: el.value?.clientWidth ?? 0, height: el.value?.clientHeight ?? CHART_HEIGHT },
    { width: tooltipEl.value?.offsetWidth || 180, height },
  )
  tooltip.value = { date: formatChartDate(param.time), rows, left: pos.left, top: pos.top }
}

function onDoubleClick(): void {
  chart?.timeScale().fitContent()
}

function initChart(): void {
  if (chart || !el.value || el.value.clientWidth === 0) return
  chart = createChart(
    el.value,
    buildPerGbChartOptions({
      width: el.value.clientWidth,
      height: el.value.clientHeight || CHART_HEIGHT,
    }),
  )
  addSeries()
  chart.subscribeCrosshairMove(onCrosshairMove)
  chart.subscribeDblClick(onDoubleClick)
}

onMounted(() => {
  initChart()
  observer = new ResizeObserver(() => {
    if (!chart && el.value && el.value.clientWidth > 0) initChart()
    else if (chart && el.value) {
      chart.applyOptions({
        width: el.value.clientWidth,
        height: el.value.clientHeight || CHART_HEIGHT,
      })
    }
  })
  observer.observe(el.value as HTMLDivElement)
})

watch(
  () => props.series,
  () => {
    addSeries()
    tooltip.value = null
  },
  { deep: true },
)

onUnmounted(() => {
  observer?.disconnect()
  observer = null
  if (chart) {
    chart.unsubscribeCrosshairMove(onCrosshairMove)
    chart.unsubscribeDblClick(onDoubleClick)
  }
  chart?.remove()
  chart = null
  seriesApis = []
  tooltip.value = null
})
</script>

<template>
  <div class="per-gb-chart-wrap">
    <div
      ref="el"
      class="per-gb-chart"
      role="img"
      :aria-label="`每 GB 平均價格走勢圖，共 ${series.length} 條線`"
    />
    <div v-if="tooltip" ref="tooltipEl" class="pg-tooltip" :style="tooltipStyle">
      <div class="pg-tt-date">{{ tooltip.date }}</div>
      <div v-for="row in tooltip.rows" :key="row.label" class="pg-tt-row">
        <span class="pg-tt-swatch" :style="{ background: row.color }" aria-hidden="true" />
        <span class="pg-tt-label">{{ row.label }}</span>
        <span class="pg-tt-value">NT${{ row.value }}/GB</span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.per-gb-chart-wrap {
  position: relative;
  width: 100%;
}

.per-gb-chart {
  width: 100%;
  height: 320px;
}

.pg-tooltip {
  position: absolute;
  z-index: 5;
  pointer-events: none;
  min-width: 150px;
  padding: 8px 10px;
  border-radius: 6px;
  background: var(--surface);
  border: 1px solid var(--border);
  box-shadow: var(--shadow-hover);
  font-size: 12px;
  line-height: 1.6;
  color: var(--text);
  white-space: nowrap;
}

.pg-tt-date {
  font-weight: 600;
  margin-bottom: 2px;
}

.pg-tt-row {
  display: flex;
  align-items: center;
  gap: 6px;
}

.pg-tt-swatch {
  width: 8px;
  height: 8px;
  border-radius: 2px;
  flex: 0 0 auto;
}

.pg-tt-label {
  color: var(--text-dim);
}

.pg-tt-value {
  margin-left: auto;
  font-variant-numeric: tabular-nums;
  font-weight: 600;
}
</style>
