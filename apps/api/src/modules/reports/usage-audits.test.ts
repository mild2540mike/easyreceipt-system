import assert from "node:assert/strict"
import { test } from "node:test"
import { loadUsageAudits } from "./usage-audits"

test("large reports load every movement while limiting audit query parameters", async () => {
  const movements = Array.from({ length: 3001 }, (_, i) => ({
    id: String(i), branchId: i < 3000 ? "A" : "B",
  }))
  const sizes: number[] = []
  const db = {
    auditLog: {
      async findMany({ where, orderBy }: {
        where: { entityId: { in: string[] }; branchId: { in: string[] } }
        orderBy: { createdAt: string }
      }) {
        const ids = where.entityId.in
        sizes.push(ids.length)
        assert.deepEqual(where.branchId.in, ids.length === 1 ? ["B"] : ["A"])
        assert.equal(orderBy.createdAt, "desc")
        return ids.flatMap((entityId) => [
          { entityId, metadataJson: "latest" },
          { entityId, metadataJson: "older" },
        ])
      },
    },
  } as unknown as Parameters<typeof loadUsageAudits>[0]
  assert.deepEqual(await loadUsageAudits(db, []), [])
  const logs = await loadUsageAudits(db, movements)
  assert.deepEqual(sizes, [500, 500, 500, 500, 500, 500, 1])
  assert.ok(logs.every((row) => row.metadataJson === "latest"))
  assert.deepEqual(logs.map((row) => row.entityId), movements.map((row) => row.id))
})
