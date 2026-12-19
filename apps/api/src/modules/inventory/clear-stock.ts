import { createHash, randomUUID } from "node:crypto"
import type { Prisma } from "@prisma/client"
import { forbidden, HttpError } from "../../utils/http-error"
import { assertBranchAccess } from "../common/permissions"

export async function previewStockClear(
  tx: Prisma.TransactionClient,
  memberId: string,
  branchId: string
) {
  const { member, branch } = await assertBranchAccess(tx, memberId, branchId)
  if (member.role !== "owner") throw forbidden("เฉพาะเจ้าของระบบที่ล้างสต็อกได้")

  const rows = await tx.branchInventory.findMany({
    where: { branchId, onHand: { not: 0 } },
    orderBy: { ingredientId: "asc" },
    select: {
      ingredientId: true, onHand: true, costPerUnit: true, updatedAt: true,
      ingredient: { select: { unit: true } },
    },
  })
  const revision = createHash("sha256")
    .update(JSON.stringify([branchId, branch.code, branch.name, rows]))
    .digest("hex")
  const preview = { branchId, name: branch.name, code: branch.code, count: rows.length, revision }
  return { preview, rows, organizationId: branch.organizationId }
}

export async function clearStock(
  tx: Prisma.TransactionClient,
  memberId: string,
  branchId: string,
  revision: string
) {
  const { preview, rows, organizationId } = await previewStockClear(tx, memberId, branchId)
  const changed = () => new HttpError(409, "ข้อมูลคลังเปลี่ยน กรุณาตรวจสอบยอดอีกครั้ง")
  if (preview.revision !== revision || !rows.length) throw changed()

  const now = new Date()
  const referenceId = randomUUID()
  const result = await tx.branchInventory.updateMany({
    where: { branchId, onHand: { not: 0 } },
    data: { onHand: 0, lastUpdatedAt: now },
  })
  if (result.count !== rows.length) throw changed()

  // Keep each batch below SQL Server's parameter limit.
  for (let i = 0; i < rows.length; i += 100) {
    await tx.stockMovement.createMany({
      data: rows.slice(i, i + 100).map((row) => ({
        branchId,
        ingredientId: row.ingredientId,
        createdByMemberId: memberId,
        movementType: row.onHand.isNegative() ? "count_adjustment_in" : "count_adjustment_out",
        quantity: row.onHand.abs(),
        unit: row.ingredient.unit,
        unitCost: row.costPerUnit,
        beforeQuantity: row.onHand,
        afterQuantity: 0,
        referenceType: "stock_clear",
        referenceId,
        occurredAt: now,
      })),
    })
  }
  await tx.auditLog.create({
    data: {
      organizationId, branchId, memberId, action: "stock_cleared",
      entityType: "branch", entityId: branchId,
      metadataJson: JSON.stringify({ referenceId, count: result.count }),
    },
  })
  return { count: result.count }
}
