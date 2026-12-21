// perGb.ts 純函數測試：解析 api/per_gb.json、圖表資料轉換、小數價格軸。
import { describe, expect, it } from "vitest"
import { buildPerGbChartOptions, buildPerGbSeriesData, parsePerGb, seriesColor } from "@/lib/perGb"
import { ParseError } from "@/composables/useItems"

const RAW = {
  crawled_at: "2026-10-03T10:46:12Z",
  unit: "TWD/GB",
  categories: [
    {
      id: "memory",
      label: "記憶體",
      series: [{ id: "all", label: "平均", points: [["2026-08-17", 423.96], ["2026-10-03", 487.77]] }],
    },
    {
      id: "ssd",
      label: "SSD",
      series: [
        { id: "pcie5", label: "PCIe 5.0", points: [["2026-08-17", 6.79]] },
        { id: "sata", label: "SATA", points: [["2026-08-17", 7.81]] },
      ],
    },
  ],
}

describe("parsePerGb", () => {
  it("正規化 compact points 為 {d, v}", () => {
    const data = parsePerGb(RAW)
    expect(data.crawledAt).toBe("2026-10-03T10:46:12Z")
    expect(data.categories[0].series[0].points).toEqual([
      { d: "2026-08-17", v: 423.96 },
      { d: "2026-10-03", v: 487.77 },
    ])
    expect(data.categories[1].series.map((s) => s.id)).toEqual(["pcie5", "sata"])
  })

  it("格式錯誤 → ParseError", () => {
    expect(() => parsePerGb(null)).toThrow(ParseError)
    expect(() => parsePerGb({ categories: [{ id: "memory", label: "記憶體", series: [{ id: "all", label: "平均", points: [["2026-08-17"]] }] }] })).toThrow(ParseError)
  })
})

describe("buildPerGbSeriesData", () => {
  it("轉 lightweight-charts LineData（日期字串、每 GB 價格）", () => {
    expect(buildPerGbSeriesData([{ d: "2026-08-17", v: 1.84 }])).toEqual([
      { time: "2026-08-17", value: 1.84 },
    ])
  })
})

describe("buildPerGbChartOptions", () => {
  it("價格軸保留小數 2 位（HDD 每 GB ~1.84）", () => {
    const opts = buildPerGbChartOptions({ width: 600, height: 320 })
    const pf = opts.localization?.priceFormatter as unknown as (p: number) => string
    expect(pf(1.84)).toBe("$1.84")
    expect(opts.localization?.dateFormat).toBe("MM-dd")
  })
})

describe("seriesColor", () => {
  it("多線循環取色", () => {
    expect(seriesColor(0)).not.toBe(seriesColor(1))
    expect(seriesColor(0)).toBe(seriesColor(5))
  })
})
