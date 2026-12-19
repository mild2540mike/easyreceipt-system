import assert from "node:assert/strict"
import { test } from "node:test"
import { Prisma } from "@prisma/client"
import { clearStock, previewStockClear } from "./clear-stock"

function fixture() {
  const rows = [5, -2, 0, 6].map((quantity, i) => ({
    branchId: i === 3 ? "B" : "A",
    ingredientId: String(i),
    ingredient: { unit: "kg", defaultPrice: 24 },
    onHand: new Prisma.Decimal(quantity),
    reservedQuantity: 1,
    costPerUnit: new Prisma.Decimal(20 + i),
    updatedAt: new Date(),
  }))
  const movements: Prisma.StockMovementCreateManyInput[] = []
  const logs: Prisma.AuditLogCreateInput[] = []
  const affected = (where: { branchId: string; onHand: { not: number } }) =>
    rows.filter((row) => row.branchId === where.branchId && !row.onHand.equals(where.onHand.not))
  const tx = {
    memberBranchAccess: {
      findUnique: async ({ where: { memberId_branchId: key } }: {
        where: { memberId_branchId: { memberId: string; branchId: string } }
      }) => key.branchId === "C" ? null : {
        member: { role: key.memberId, status: "active" },
        branch: { name: key.branchId, code: key.branchId, isActive: true, organizationId: "org" },
      },
    },
    branchInventory: {
      findMany: async ({ where }: { where: Parameters<typeof affected>[0] }) =>
        affected(where).map((row) => ({ ...row })),
      updateMany: async ({ where, data }: {
        where: Parameters<typeof affected>[0]; data: { onHand: number }
      }) => {
        assert.deepEqual(Object.keys(data).sort(), ["lastUpdatedAt", "onHand"])
        const selected = affected(where)
        for (const row of selected) row.onHand = new Prisma.Decimal(data.onHand)
        return { count: selected.length }
      },
    },
    stockMovement: {
      createMany: async ({ data }: { data: Prisma.StockMovementCreateManyInput[] }) => movements.push(...data),
    },
    auditLog: {
      create: async ({ data }: { data: Prisma.AuditLogCreateInput }) => logs.push(data),
    },
  } as unknown as Prisma.TransactionClient
  return { tx, rows, movements, logs }
}

test("owner clears only nonzero balances in the previewed school and records adjustments", async () => {
  const { tx, rows, movements, logs } = fixture()
  const { preview } = await previewStockClear(tx, "owner", "A")
  assert.equal(preview.count, 2)
  assert.deepEqual(rows.map((r) => Number(r.onHand)), [5, -2, 0, 6])
  assert.deepEqual(await clearStock(tx, "owner", "A", preview.revision), { count: 2 })
  assert.deepEqual(rows.map((r) => Number(r.onHand)), [0, 0, 0, 6])
  assert.deepEqual(rows.map((r) => Number(r.costPerUnit)), [20, 21, 22, 23])
  assert.deepEqual(movements.map((m) => [m.branchId, Number(m.beforeQuantity), m.afterQuantity]),
    [["A", 5, 0], ["A", -2, 0]])
  assert.equal(logs.length, 1)
  await assert.rejects(clearStock(tx, "owner", "A", preview.revision), { statusCode: 409 })
})

test("rejects unauthorized, cross-school and stale confirmations before writing", async () => {
  const { tx, rows, movements, logs } = fixture()
  const { preview } = await previewStockClear(tx, "owner", "A")
  await assert.rejects(clearStock(tx, "manager", "A", preview.revision), { statusCode: 403 })
  await assert.rejects(clearStock(tx, "owner", "C", preview.revision), { statusCode: 403 })
  await assert.rejects(clearStock(tx, "owner", "B", preview.revision), { statusCode: 409 })
  rows[0].onHand = new Prisma.Decimal(9)
  await assert.rejects(clearStock(tx, "owner", "A", preview.revision), { statusCode: 409 })
  assert.deepEqual(rows.map((r) => Number(r.onHand)), [9, -2, 0, 6])
  assert.equal(movements.length + logs.length, 0)
})
