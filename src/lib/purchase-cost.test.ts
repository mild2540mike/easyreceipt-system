import assert from "node:assert/strict"
import { test } from "node:test"
import { refreshPurchaseCosts } from "./purchase-cost"

test("branch cost refresh preserves explicit prices and unrelated lines", () => {
  const line = { id: "1", ingredientId: "coconut", quantity: 1, unit: "kg", unitPrice: 20 }
  const items = [
    { ...line, useBranchCost: true },
    { ...line, id: "2", useBranchCost: false },
    { ...line, id: "3", ingredientId: "rice", useBranchCost: true },
    { ...line, id: "4" },
  ]
  for (const costPerUnit of [15, 25, 0]) {
    const result = refreshPurchaseCosts(items, [{ ingredientId: "coconut", costPerUnit }])
    assert.deepEqual(result.map((item) => item.unitPrice), [costPerUnit, 20, 20, 20])
  }
  assert.equal(items[0].unitPrice, 20)
})
