// 每 GB 平均價格走勢（api/per_gb.json）
export interface PerGbPoint {
  d: string // "yyyy-mm-dd"
  v: number // TWD / GB（已四捨五入至小數 2 位）
}

export interface PerGbSeries {
  id: string // all / pcie5 / pcie4 / pcie3 / sata
  label: string
  points: PerGbPoint[]
}

export interface PerGbCategory {
  id: string // memory / hdd / ssd
  label: string
  series: PerGbSeries[]
}

export interface PerGbData {
  crawledAt: string | null
  unit: string
  categories: PerGbCategory[]
}
