import { stockAmounts, stockTotals } from "@/lib/stock-check"

const money = new Intl.NumberFormat("th-TH", {
  style: "currency",
  currency: "THB",
  minimumFractionDigits: 2,
})

export function formatStockMoney(satang: number) {
  return money.format(satang / 100)
}

type Amounts = ReturnType<typeof stockAmounts>

function ValueColumns({ amounts }: { amounts: Amounts }) {
  const delta = amounts.difference
  const sign = delta === null || delta === 0 ? "" : delta < 0 ? "ขาด" : "เกิน"
  return (
    <dl className="grid gap-2 text-sm sm:grid-cols-3 sm:gap-4">
      {(["system", "actual", "difference"] as const).map((key) => {
        const value = amounts[key]
        const diff = key === "difference"
        return (
          <div key={key} className="flex min-w-0 justify-between gap-2 sm:block">
            <dt className="shrink-0 text-muted-foreground">
              {key === "system" ? "ในระบบ" : key === "actual" ? "นับได้จริง" : "ผลต่าง"}
              {diff && sign && " · " + sign}
            </dt>
            <dd className={`break-all text-right font-semibold tabular-nums sm:mt-1 sm:text-left ${
              diff && delta
                ? delta < 0 ? "text-red-700" : "text-emerald-700"
                : ""
            }`}>
              {value === null ? "—" : (diff && value > 0 ? "+" : "") + formatStockMoney(value)}
            </dd>
          </div>
        )
      })}
    </dl>
  )
}

export function StockLineValues({ system, actual, cost }: {
  system: number
  actual: number | null
  cost: number
}) {
  return (
    <div className="space-y-2 rounded-lg bg-muted/50 p-3">
      <p className="text-xs text-muted-foreground">
        ต้นทุน/หน่วย (โรงเรียนนี้) {money.format(cost)}
      </p>
      <ValueColumns amounts={stockAmounts(system, actual, cost)} />
    </div>
  )
}

export function StockValueSummary({ rows, scope }: { rows: Amounts[]; scope: string }) {
  const totals = stockTotals(rows)
  if (!totals.count) return null
  return (
    <section className="space-y-3 rounded-lg border border-border bg-background p-4">
      <h3 className="font-semibold">มูลค่ารวม · {scope} {totals.count} รายการ</h3>
      <ValueColumns amounts={totals} />
    </section>
  )
}
