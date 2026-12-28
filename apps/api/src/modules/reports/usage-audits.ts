import type { PrismaClient } from "@prisma/client"

// Bound both IN lists, even when a report spans many schools.
export async function loadUsageAudits(
  db: Pick<PrismaClient, "auditLog">,
  authorizedMovements: readonly { id: string; branchId: string }[]
) {
  const logs: { entityId: string; metadataJson: string | null }[] = []
  const batchSize = 500
  for (let offset = 0; offset < authorizedMovements.length; offset += batchSize) {
    const batch = authorizedMovements.slice(offset, offset + batchSize)
    const rows = await db.auditLog.findMany({
      where: {
        branchId: { in: [...new Set(batch.map((movement) => movement.branchId))] },
        action: "usage_out",
        entityType: "stock_movement",
        entityId: { in: batch.map((movement) => movement.id) },
      },
      select: { entityId: true, metadataJson: true },
      // Each movement belongs to one batch. Keep its latest audit first.
      orderBy: { createdAt: "desc" },
    })
    const seen = new Set<string>()
    for (const row of rows) {
      if (seen.has(row.entityId)) continue
      seen.add(row.entityId)
      logs.push(row)
    }
  }
  return logs
}
