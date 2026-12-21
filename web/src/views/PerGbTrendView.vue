<script setup lang="ts">
// web/src/views/PerGbTrendView.vue — 記憶體 / HDD / SSD 每 GB 平均價格走勢
import { computed } from "vue"
import PerGbChart from "@/components/PerGbChart.vue"
import ErrorState from "@/components/ErrorState.vue"
import { usePerGbTrends } from "@/composables/usePerGbTrends"
import { formatDateTime } from "@/utils/format"
import { seriesColor } from "@/lib/perGb"

const { data, loading, error, retry } = usePerGbTrends()
const categories = computed(() => data.value?.categories ?? [])
</script>

<template>
  <main class="per-gb-page">
    <header class="pg-head">
      <h1>每 GB 平均價格走勢</h1>
      <p class="pg-desc">
        記憶體 / HDD / SSD 每日平均每 GB 價格（各商品售價 ÷ 容量後取平均）。SSD 依介面分組：PCIe 5.0 / 4.0 / 3.0 / SATA。
        <span v-if="data?.crawledAt">資料時間：{{ formatDateTime(data.crawledAt) }}</span>
      </p>
    </header>

    <div v-if="loading" class="pg-loading" aria-busy="true">載入中…</div>

    <ErrorState v-else-if="error" :kind="error" @retry="retry" />

    <template v-else>
      <section v-for="cat in categories" :key="cat.id" class="pg-card" :aria-label="`${cat.label} 每 GB 平均價格`">
        <div class="pg-card-head">
          <h2>{{ cat.label }}</h2>
          <ul class="pg-legend">
            <li v-for="(s, i) in cat.series" :key="s.id">
              <span class="pg-swatch" :style="{ background: seriesColor(i) }" aria-hidden="true" />
              {{ s.label }}
            </li>
          </ul>
        </div>
        <PerGbChart v-if="cat.series.length" :series="cat.series" />
        <p v-else class="pg-empty">暫無有效容量資料</p>
      </section>
    </template>
  </main>
</template>

<style scoped>
.per-gb-page {
  max-width: 1100px;
  margin: 0 auto;
  padding: 20px 16px 48px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.pg-head h1 {
  font-size: 1.35rem;
  font-weight: 800;
  margin-bottom: 6px;
}

.pg-desc {
  color: var(--text-dim);
  font-size: 0.82rem;
  line-height: 1.6;
}

.pg-desc span {
  display: block;
}

.pg-loading {
  padding: 48px 16px;
  text-align: center;
  color: var(--text-dim);
}

.pg-card {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 16px;
  box-shadow: var(--shadow);
}

.pg-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px 16px;
  margin-bottom: 8px;
}

.pg-card-head h2 {
  font-size: 1rem;
  font-weight: 700;
}

.pg-legend {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 12px;
  list-style: none;
  margin: 0;
  padding: 0;
  font-size: 0.78rem;
  color: var(--text-dim);
}

.pg-legend li {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.pg-swatch {
  width: 10px;
  height: 3px;
  border-radius: 2px;
  display: inline-block;
}

.pg-empty {
  padding: 32px 0;
  text-align: center;
  color: var(--text-dim);
  font-size: 0.85rem;
}

@media (max-width: 639px) {
  .per-gb-page {
    padding: 14px 10px 40px;
  }
  .pg-card {
    padding: 12px 8px;
  }
}
</style>
