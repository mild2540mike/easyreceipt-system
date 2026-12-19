import { formatCount, formatStockCheckTime } from "./stock-check"
import type { StockReport } from "./stock-check-report"

const headings = ["วัตถุดิบ", "หน่วย", "ต้นทุน/หน่วย", "ในระบบ", "นับจริง", "ต่าง (+/−)", "มูลค่าระบบ", "มูลค่าจริง", "เงินต่าง (+/−)"]
const signatures = "ผู้ตรวจนับ ________________________          แม่ครัวผู้ตรวจสอบและยืนยัน ________________________          วันที่ ____ / ____ / ________"
const title = "รายงานผลการตรวจนับสต็อก"
const money = new Intl.NumberFormat("th-TH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })

function rows(report: StockReport) {
  return report.lines.map(({ item, cost, amounts, estimated }) => [
    item.name + (estimated ? " *" : ""), item.unit, cost ?? null,
    item.systemQuantity, item.actualQuantity, item.difference,
    amounts ? amounts.system / 100 : null,
    amounts ? amounts.actual! / 100 : null,
    amounts ? amounts.difference! / 100 : null,
  ])
}

function sums({ totals }: StockReport) {
  return [totals.system, totals.actual, totals.difference].map((n) => totals.count ? n / 100 : null)
}

export async function stockExcel(report: StockReport) {
  const { default: ExcelJS } = await import("exceljs")
  const workbook = new ExcelJS.Workbook()
  const sheet = workbook.addWorksheet("ผลตรวจนับ", {
    views: [{ state: "frozen", ySplit: 5, xSplit: 1 }],
    pageSetup: { orientation: "landscape", paperSize: 9, fitToPage: true, fitToWidth: 1, fitToHeight: 0, printTitlesRow: "1:5" },
  })
  sheet.columns = [34, 12, 16, 14, 14, 14, 18, 18, 18, 24].map((width) => ({ width }))
  const banner = (value: string, height: number) => {
    const row = sheet.addRow([value])
    sheet.mergeCells(row.number, 1, row.number, 10)
    row.height = height
    row.getCell(1).alignment = { vertical: "middle", wrapText: true }
    return row
  }
  banner(title + "  ·  " + report.school, 36).font = { bold: true, size: 15, color: { argb: "FF075985" } }
  banner("ตรวจนับ " + report.counted + "    |    " + report.record, 30)
  banner("เลขที่ " + report.id + "    |    จำนวน " + report.lines.length + " รายการ    |    หน่วยเงิน บาท", 22)
  banner(report.notes || "ผลต่าง = นับจริง − ในระบบ     ลบ คือ ขาด     บวก คือ เกิน", 23)
  const header = sheet.addRow([...headings, "เวลาตรวจนับ"])
  header.height = 28
  header.font = { bold: true, color: { argb: "FFFFFFFF" } }
  header.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF075985" } }
  const data = rows(report)
  data.forEach((values, index) => {
    const row = sheet.addRow([...values, formatStockCheckTime(report.lines[index].item.countedAt)])
    row.height = Math.max(26, Math.ceil(String(values[0]).length / 24) * 19, Math.ceil(String(values[1]).length / 8) * 19)
    row.alignment = { vertical: "middle", wrapText: true }
    if (index % 2 === 0) row.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF0F7FA" } }
  })
  const total = sheet.addRow(["รวมมูลค่า (บาท)", null, null, null, null, null, ...sums(report)])
  total.height = 28
  total.font = { bold: true }
  total.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFD9EDF6" } }
  for (let n = 6; n <= total.number; n++) {
    for (let col = 3; col <= 9; col++) {
      const cell = sheet.getCell(n, col)
      const fmt = col >= 4 && col <= 6 ? "#,##0.###" : "#,##0.00"
      cell.numFmt = col === 6 || col === 9 ? '[Green]"+"' + fmt + ';[Red]"-"' + fmt + ';0' : fmt
    }
  }
  banner(signatures, 65)
  sheet.headerFooter.oddFooter = "&R&P / &N"
  return new Blob([await workbook.xlsx.writeBuffer()], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" })
}

const width = 1754
const height = 1240
const pageSize = 13
const ink = "#163249"
const blue = "#075985"
const display = (value: number | null, signed = false, quantity = false) =>
  value === null ? "—" : (signed && value > 0 ? "+" : "") + (quantity ? formatCount(value) : money.format(value))

export async function stockPages(report: StockReport, type: "image/png" | "image/jpeg") {
  await document.fonts.ready
  const canvas = document.createElement("canvas")
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext("2d")
  if (!ctx) throw new Error("ไม่สามารถสร้างหน้ารายงานได้")
  const font = getComputedStyle(document.body).fontFamily
  const text = (s: string, x: number, y: number, max: number, size = 22, color = ink, right = false, bold = false) => {
    ctx.font = (bold ? "700 " : "400 ") + size + "px " + font
    ctx.textAlign = right ? "right" : "left"
    ctx.fillStyle = color
    ctx.fillText(s, x, y, max)
  }
  const band = (y: number, h: number, color: string) => {
    ctx.fillStyle = color
    ctx.fillRect(60, y, width - 120, h)
  }
  const data = rows(report)
  const pages: Blob[] = []
  const count = Math.max(1, Math.ceil(data.length / pageSize))
  const edges = [60, 454, 580, 750, 887, 1024, 1160, 1334, 1508, 1694]
  for (let p = 0; p < count; p++) {
    ctx.fillStyle = "white"
    ctx.fillRect(0, 0, width, height)
    text(title, 60, 82, 1080, 40, blue, false, true)
    text("หน้า " + (p + 1) + " / " + count + "   ·   หน่วยเงิน บาท", 1694, 76, 480, 22, blue, true)
    text(report.school, 60, 133, 790, 29, ink, false, true)
    text("ตรวจนับ " + report.counted, 1694, 133, 810, 23, ink, true)
    text(report.record, 60, 172, 900, 20)
    text("เลขที่ " + report.id, 1694, 172, 680, 19, ink, true)
    band(196, 54, blue)
    headings.forEach((label, i) => text(label, i < 2 ? edges[i] + 12 : edges[i + 1] - 12, 232, edges[i + 1] - edges[i] - 24, 21, "white", i >= 2, true))
    const chunk = data.slice(p * pageSize, (p + 1) * pageSize)
    chunk.forEach((row, index) => {
      const y = 250 + index * 56
      if (index % 2 === 0) band(y, 56, "#eef6fa")
      row.forEach((value, i) => {
        const max = edges[i + 1] - edges[i] - 24
        const signed = i === 5 || i === 8
        const color = signed && value ? Number(value) < 0 ? "#b42318" : "#057451" : ink
        const label = typeof value === "string" ? value : display(value, signed, i >= 3 && i <= 5)
        if (i === 0 && label.length > 30) {
          const chars = Array.from(label)
          let mid = Math.ceil(chars.length / 2)
          while (mid < chars.length && /\p{M}/u.test(chars[mid])) mid++
          text(chars.slice(0, mid).join(""), 72, y + 22, max, 19)
          text(chars.slice(mid).join(""), 72, y + 46, max, 19)
        } else {
          text(label, i < 2 ? edges[i] + 12 : edges[i + 1] - 12, y + 36, max, 22, color, i >= 2, signed)
        }
      })
    })
    const y = 250 + chunk.length * 56
    band(y, 58, "#d8ecf5")
    text("รวมทั้งรายงาน   " + data.length + " รายการ     ·     คิดมูลค่าได้ " + report.totals.count + " รายการ", 72, y + 38, 1030, 23, blue, false, true)
    sums(report).forEach((n, i) => text(display(n, i === 2), edges[i + 7] - 12, y + 38, 152, 23, blue, true, true))
    text("ผลต่าง = นับจริง − ในระบบ    ลบ คือ ขาด    บวก คือ เกิน     " + report.notes, 60, y + 95, 1634, 19)
    text(signatures, 60, y + 177, 1634, 24)
    pages.push(await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error("สร้างภาพไม่สำเร็จ")), type, 0.96)
    ))
  }
  return pages
}

// One full-page JPEG per A4 page preserves browser shaping of Thai glyphs.
export function stockPdf(images: Blob[]) {
  const parts: BlobPart[] = []
  const offsets: number[] = []
  let length = 0
  const write = (data: string | Blob) => {
    parts.push(data)
    // PDF syntax here is ASCII. Images are binary blobs.
    length += typeof data === "string" ? data.length : data.size
  }
  const object = (id: number, body: string, stream?: Blob) => {
    offsets[id] = length
    write(id + " 0 obj\n" + body + "\n")
    if (stream) {
      write("stream\n")
      write(stream)
      write("\nendstream\n")
    }
    write("endobj\n")
  }
  write("%PDF-1.4\n")
  object(1, "<< /Type /Catalog /Pages 2 0 R >>")
  const kids = images.map((_, i) => (4 + i * 2) + " 0 R").join(" ")
  object(2, `<< /Type /Pages /Count ${images.length} /Kids [${kids}] >>`)
  const paint = new Blob(["q 842 0 0 595 0 0 cm /PageImage Do Q"])
  object(3, `<< /Length ${paint.size} >>`, paint)
  images.forEach((image, index) => {
    const id = 4 + index * 2
    object(id, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 842 595] /Resources << /XObject << /PageImage ${id + 1} 0 R >> >> /Contents 3 0 R >>`)
    object(id + 1, `<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${image.size} >>`, image)
  })
  const xref = length
  write(`xref\n0 ${offsets.length}\n0000000000 65535 f \n`)
  offsets.slice(1).forEach((offset) => write(String(offset).padStart(10, "0") + " 00000 n \n"))
  write(`trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`)
  return new Blob(parts, { type: "application/pdf" })
}

export async function exportStockReport(report: StockReport, format: "pdf" | "png" | "xlsx") {
  const base = ["stock", report.school, report.dateKey, report.id.slice(-8)].join("-").replace(/[\\/:*?"<>|]/g, "_")
  let blob: Blob
  let extension: string = format
  if (format === "xlsx") {
    blob = await stockExcel(report)
  } else if (format === "pdf") {
    blob = stockPdf(await stockPages(report, "image/jpeg"))
  } else {
    const pages = await stockPages(report, "image/png")
    if (pages.length === 1) blob = pages[0]
    else {
      const { default: JSZip } = await import("jszip")
      const zip = new JSZip()
      pages.forEach((page, i) => zip.file(base + "-" + String(i + 1).padStart(3, "0") + ".png", page))
      blob = await zip.generateAsync({ type: "blob" })
      extension = "zip"
    }
  }
  const link = document.createElement("a")
  link.href = URL.createObjectURL(blob)
  link.download = base + "." + extension
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(link.href), 60000)
}
