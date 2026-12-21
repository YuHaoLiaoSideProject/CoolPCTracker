// web/src/composables/usePerGbTrends.ts — 載入 api/per_gb.json（每 GB 平均價格走勢）
import { onMounted, ref } from "vue"
import { ParseError, type LoadError } from "@/composables/useItems"
import { parsePerGb } from "@/lib/perGb"
import type { PerGbData } from "@/types/perGb"

const PER_GB_URL = `${import.meta.env.BASE_URL}api/per_gb.json`

export function usePerGbTrends() {
  const data = ref<PerGbData | null>(null)
  const loading = ref(true)
  const error = ref<LoadError>(null)

  async function load(): Promise<void> {
    loading.value = true
    error.value = null
    try {
      const res = await fetch(PER_GB_URL)
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const raw: unknown = await res.json()
      data.value = parsePerGb(raw)
    } catch (e) {
      error.value = e instanceof ParseError || e instanceof SyntaxError ? "parse" : "fetch"
      data.value = null
    } finally {
      loading.value = false
    }
  }

  onMounted(load)
  return { data, loading, error, retry: load }
}
