"use client"

import { useState } from "react"
import { FileSpreadsheet, FileText, ImageDown } from "lucide-react"
import { Button } from "@/components/ui/button"
import type { StockReport } from "@/lib/stock-check-report"

const formats = [
  { id: "pdf", label: "ดาวน์โหลด PDF", Icon: FileText },
  { id: "png", label: "รูปภาพ PNG", Icon: ImageDown },
  { id: "xlsx", label: "Excel", Icon: FileSpreadsheet },
] as const

export function StockReportActions({ report }: { report: StockReport }) {
  const [busy, setBusy] = useState("")
  const [error, setError] = useState(false)

  async function download(format: typeof formats[number]["id"]) {
    if (busy) return
    setBusy(format)
    setError(false)
    try {
      const { exportStockReport } = await import("@/lib/stock-report-export")
      await exportStockReport(report, format)
    } catch {
      setError(true)
    } finally {
      setBusy("")
    }
  }

  return (
    <section className="space-y-3 rounded-xl border bg-background p-4">
      <h3 className="font-semibold">รายงานตรวจนับสำหรับลงชื่อยืนยัน{report.id === "DRAFT" && " · ฉบับร่างเฉพาะรายการที่ยืนยันแล้ว"}</h3>
      <div className="flex flex-wrap gap-2">
        {formats.map(({ id, label, Icon }) => (
          <Button key={id} variant={id === "pdf" ? "default" : "outline"}
            className="h-11 grow" disabled={!!busy} onClick={() => download(id)}>
            <Icon /> {busy === id ? "กำลังสร้างไฟล์…" : label}
          </Button>
        ))}
      </div>
      <p className="text-sm text-muted-foreground">
        เปิด PDF เพื่อพิมพ์บนกระดาษ A4 แนวนอน · รูปภาพหลายหน้าจะรวมในไฟล์ ZIP
      </p>
      {error && <p role="alert" className="text-red-700">สร้างรายงานไม่สำเร็จ กรุณาลองใหม่อีกครั้ง</p>}
    </section>
  )
}
