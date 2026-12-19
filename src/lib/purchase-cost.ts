import type { InventoryItem, PurchaseItem } from "./easyreceipt-data"

export function refreshPurchaseCosts(
  items: PurchaseItem[],
  inventory: Pick<InventoryItem, "ingredientId" | "costPerUnit">[]
) {
  if (!items.some((item) => item.useBranchCost)) return items

  const costs = new Map(inventory.map((row) => [row.ingredientId, row.costPerUnit]))
  return items.map((item) => {
    const cost = costs.get(item.ingredientId)
    return item.useBranchCost && cost !== undefined && cost !== item.unitPrice
      ? { ...item, unitPrice: cost }
      : item
  })
}
