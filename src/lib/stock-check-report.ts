import {
  countDifference, countNeedsReview, formatStockCheckTime, parseCount, stockAmounts, stockTotals,
  type SavedStockCheck, type StockCheckItem, type StockCheckDraft,
} from "./stock-check"

export function stockCheckReport(
  check: SavedStockCheck,
  school: string,
  inventory: ReadonlyMap<string, StockCheckItem>
) {
  const lines = check.items.map((item) => {
    const current = inventory.get(item.ingredientId)
    const cost = item.costPerUnit ?? (current?.unit === item.unit ? current.costPerUnit : undefined)
    const estimated = item.costPerUnit == null && cost !== undefined
    const amounts = cost === undefined ? null : stockAmounts(item.systemQuantity, item.actualQuantity, cost)
    return { item, cost, estimated, amounts }
  })
  const totals = stockTotals(lines.flatMap(({ amounts }) => amounts ? [amounts] : []))
  const times = lines.map(({ item }) => Date.parse(item.countedAt))
  const first = times.length ? Math.min(...times) : Date.parse(check.startedAt)
  const last = times.length ? Math.max(...times) : first
  const date = (time: number) => formatStockCheckTime(new Date(time).toISOString())
  const counted = date(first) === date(last) ? date(first) : date(first) + " – " + date(last)
  const notes = [
    lines.some((line) => line.estimated) && "* ใช้ต้นทุนปัจจุบันแทนต้นทุนเดิมที่ไม่มีบันทึก",
    totals.count < lines.length && "— ไม่มีต้นทุนที่ใช้ได้ จึงไม่รวมในยอดเงิน",
  ].filter(Boolean).join("   ")
  return {
    school: check.branchName || school, lines, totals, counted, notes,
    record: "บันทึก " + formatStockCheckTime(check.savedAt) + " โดย " + check.createdByName,
    id: check.id,
    dateKey: new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Bangkok" }).format(first),
  }
}

export type StockReport = ReturnType<typeof stockCheckReport>

export function draftStockReport(
  draft: StockCheckDraft,
  school: string,
  inventory: ReadonlyMap<string, StockCheckItem>,
  author: string
): StockReport | null {
  const items: SavedStockCheck["items"] = []
  for (const [ingredientId, entry] of Object.entries(draft.entries)) {
    if (!entry.confirmed) continue
    const row = inventory.get(ingredientId)
    const actualQuantity = parseCount(entry.actual)
    if (!row || actualQuantity === null || countNeedsReview(entry, row)) return null
    items.push({
      id: ingredientId, ingredientId, name: entry.name, unit: entry.unit,
      systemQuantity: entry.systemQuantity, actualQuantity,
      difference: countDifference(actualQuantity, entry.systemQuantity),
      costPerUnit: row.costPerUnit, countedAt: entry.countedAt,
    })
  }
  if (!items.length || draft.pendingSave) return null
  const report = stockCheckReport({
    id: "DRAFT", branchId: "", startedAt: draft.startedAt, savedAt: draft.startedAt,
    createdByName: author, itemCount: items.length, items,
  }, school, inventory)
  return { ...report, record: "ฉบับร่าง · ยังไม่ปรับยอดคลัง · ผู้จัดทำ " + author }
}
