"use client"

import {
  Fragment,
  useCallback,
  useDeferredValue,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ComponentProps,
  type FormEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react"
import { createPortal } from "react-dom"
import Link from "next/link"
import { useRouter } from "next/navigation"
import ExcelJS from "exceljs"
import { Bar, BarChart, CartesianGrid, Cell, XAxis, YAxis } from "recharts"
import {
  AlertTriangle,
  ArrowDownWideNarrow,
  ArrowUpNarrowWide,
  ArrowLeft,
  BarChart3,
  Bell,
  BookOpen,
  Building2,
  CalendarIcon,
  ChefHat,
  ChevronDown,
  CircleDollarSign,
  CircleCheck,
  ClipboardCheck,
  Database,
  Download,
  ExternalLink,
  ImageUp,
  KeyRound,
  LayoutDashboard,
  List,
  LoaderCircle,
  LockKeyhole,
  LogIn,
  LogOut,
  Maximize2,
  MessageCircle,
  Minimize2,
  MoreHorizontal,
  Minus,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  Pencil,
  Pin,
  Plus,
  ReceiptText,
  RotateCcw,
  Save,
  Search,
  Send,
  ShieldCheck,
  ShoppingCart,
  Table2,
  Trash2,
  UserPlus,
  UserRound,
  Users,
  X,
} from "lucide-react"
import type { LucideIcon } from "lucide-react"
import { th } from "date-fns/locale"
import type { DateRange } from "react-day-picker"

import { Badge } from "@/components/ui/badge"
import { Button, buttonVariants } from "@/components/ui/button"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Calendar } from "@/components/ui/calendar"
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Separator } from "@/components/ui/separator"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { toast } from "@/components/ui/toast"
import {
  type EasyReceiptStore,
  type InventoryRow,
  type RecipeFormInput,
  type RecipeImpact,
  type StockStatus,
  type UsageDraftItem,
} from "@/hooks/use-easyreceipt-store"
import {
  useEasyReceipt,
  useEasyReceiptLayout,
} from "@/components/easyreceipt/easyreceipt-provider"
import {
  menuPermissionKeys,
  memberCanViewMenu,
  normalizeMemberPermissions,
} from "@/lib/easyreceipt-data"
import { rankIngredientSearchCandidates } from "@/lib/ingredient-matching"
import { preparePurchaseScanImage } from "@/lib/purchase-scan-image"
import type {
  MenuPermissionKey,
  ManagedBranch,
  MemberMenuPermissions,
  MemberRole,
  MemberStatus,
  PurchaseItem,
  RecipeIngredient,
  ViewId,
} from "@/lib/easyreceipt-data"
import type {
  NotificationChange,
  SystemNotification,
} from "@/lib/easyreceipt-api"
import { saveDailySummaryImages } from "@/lib/daily-summary-image"
import { cn } from "@/lib/utils"
import { LastStockCount } from "./last-stock-count"
import { StockCheckView } from "@/components/easyreceipt/stock-check-view"
import { totalStockSatang } from "@/lib/stock-check"
import { apiPreviewStockClear, type StockClearPreview } from "@/lib/easyreceipt-api"

type NavItem = {
  id: ViewId
  label: string
  shortLabel: string
  description: string
  href: string
  icon: LucideIcon
  color: string
}

const isBudgetManagementPageEnabled = true
const isCashFlowReportTabEnabled = false
const isDashboardPageEnabled = false

type AppToastType = "success" | "info" | "warning" | "error"

function showAppToast({
  id,
  type,
  title,
  description,
}: {
  id: string
  type: AppToastType
  title: string
  description?: string
}) {
  toast.add({
    id,
    type,
    title,
    description,
    timeout:
      type === "error" || type === "warning"
        ? 8000
        : type === "success"
          ? 4000
          : 5000,
    priority: type === "error" ? "high" : "low",
  })
}
const isRecipePinButtonEnabled = false
const appVersion = process.env.NEXT_PUBLIC_APP_VERSION

const navItems: NavItem[] = [
  {
    id: "dashboard",
    label: "แดชบอร์ด",
    shortLabel: "สรุป",
    description: "ภาพรวมต้นทุนและสต็อก",
    href: "/portal",
    icon: LayoutDashboard,
    color: "text-sky-700 bg-sky-50 border-sky-200",
  },
  {
    id: "purchase",
    label: "บันทึกของมาเพิ่ม",
    shortLabel: "ของเข้า",
    description: "บันทึกรายการของเข้าและยอดรวม",
    href: "/portal/purchase",
    icon: Plus,
    color: "text-amber-700 bg-amber-50 border-amber-200",
  },
  {
    id: "usage",
    label: "บันทึกของใช้ไป",
    shortLabel: "ของใช้ไป",
    description: "บันทึกวัตถุดิบที่ใช้และตัดคลังทันที",
    href: "/portal/usage",
    icon: Minus,
    color: "text-rose-700 bg-rose-50 border-rose-200",
  },
  {
    id: "stock",
    label: "คลังวัตถุดิบ",
    shortLabel: "คลัง",
    description: "คงเหลือ แจ้งเตือน และจุดสั่งซื้อ",
    href: "/portal/stock",
    icon: Package,
    color: "text-emerald-700 bg-emerald-50 border-emerald-200",
  },
  {
    id: "stock-check",
    label: "เช็คสต็อก",
    shortLabel: "เช็คสต็อก",
    description: "นับของจริงและเทียบยอดในระบบ",
    href: "/portal/stock/check",
    icon: ClipboardCheck,
    color: "text-sky-800 bg-sky-50 border-sky-200",
  },
  {
    id: "recipes",
    label: "ทดลองสูตรอาหาร",
    shortLabel: "ทดลอง",
    description: "ตัดสต็อกตามสูตรการใช้งาน",
    href: "/portal/recipes",
    icon: ChefHat,
    color: "text-rose-700 bg-rose-50 border-rose-200",
  },
  {
    id: "reports",
    label: "รายงาน",
    shortLabel: "รายงาน",
    description: "ต้นทุน กระแสเงินสด และยอดใช้",
    href: "/portal/reports",
    icon: BarChart3,
    color: "text-violet-700 bg-violet-50 border-violet-200",
  },
  {
    id: "budgets",
    label: "งบรายวัน",
    shortLabel: "งบ",
    description: "กำหนด budget รายวันของแต่ละสาขา",
    href: "/portal/budgets",
    icon: CircleDollarSign,
    color: "text-lime-700 bg-lime-50 border-lime-200",
  },
  {
    id: "branches",
    label: "จัดการสาขา",
    shortLabel: "สาขา",
    description: "เพิ่ม แก้ไข และปิดใช้งานสาขา",
    href: "/portal/branches",
    icon: Building2,
    color: "text-blue-700 bg-blue-50 border-blue-200",
  },
  {
    id: "members",
    label: "สมาชิก",
    shortLabel: "สมาชิก",
    description: "สิทธิ์ผู้ใช้งานและสถานะบัญชี",
    href: "/portal/members",
    icon: Users,
    color: "text-cyan-700 bg-cyan-50 border-cyan-200",
  },
]

function canAccessMemberManagement(member: Store["currentMember"]) {
  return memberCanViewMenu(member, "members")
}

function canAccessBudgetManagement(member: Store["currentMember"]) {
  return memberCanViewMenu(member, "budgets")
}

function canAccessBranchManagement(member: Store["currentMember"]) {
  return member?.role === "owner"
}

function canAccessReports(member: Store["currentMember"]) {
  return memberCanViewMenu(member, "reports")
}

function canAccessPurchase(member: Store["currentMember"]) {
  return memberCanViewMenu(member, "purchase")
}

function canAccessStock(member: Store["currentMember"]) {
  return memberCanViewMenu(member, "stock")
}

function canAccessView(view: ViewId, member: Store["currentMember"]) {
  if (view === "dashboard") {
    return isDashboardPageEnabled
  }

  if (view === "purchase") {
    return canAccessPurchase(member)
  }

  if (view === "usage") {
    return memberCanViewMenu(member, "usage")
  }

  if (view === "stock-check") return memberCanViewMenu(member, "stock-check")

  if (view === "stock") {
    return canAccessStock(member)
  }

  if (view === "recipes") {
    return memberCanViewMenu(member, "recipes")
  }

  if (view === "reports") {
    return canAccessReports(member)
  }

  if (view === "members") {
    return canAccessMemberManagement(member)
  }

  if (view === "budgets") {
    return isBudgetManagementPageEnabled && canAccessBudgetManagement(member)
  }

  if (view === "branches") {
    return canAccessBranchManagement(member)
  }

  return true
}

function visibleNavItems(member: Store["currentMember"]) {
  return navItems.filter(
    (item) =>
      (item.id !== "dashboard" || isDashboardPageEnabled) &&
      (item.id !== "purchase" || canAccessPurchase(member)) &&
      (item.id !== "usage" || memberCanViewMenu(member, "usage")) &&
      (item.id !== "stock" || canAccessStock(member)) &&
      (item.id !== "stock-check" || memberCanViewMenu(member, "stock-check")) &&
      (item.id !== "recipes" || memberCanViewMenu(member, "recipes")) &&
      (item.id !== "reports" || canAccessReports(member)) &&
      (item.id !== "members" || canAccessMemberManagement(member)) &&
      (item.id !== "branches" || canAccessBranchManagement(member)) &&
      (item.id !== "budgets" ||
        (isBudgetManagementPageEnabled && canAccessBudgetManagement(member)))
  )
}

const currencyFormatter = new Intl.NumberFormat("th-TH", {
  style: "currency",
  currency: "THB",
  maximumFractionDigits: 2,
})

const decimalFormatter = new Intl.NumberFormat("th-TH", {
  maximumFractionDigits: 2,
})

function formatCurrency(value: number) {
  return currencyFormatter.format(Math.max(value, 0))
}

function formatCompactCurrency(value: number) {
  return new Intl.NumberFormat("th-TH", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(Math.max(value, 0))
}

function formatNumber(value: number) {
  return decimalFormatter.format(value)
}

function formatMetricValue(metric: Store["reportCashFlowMetrics"][number]) {
  if (metric.id === "purchase-total") {
    return formatCurrency(metric.value)
  }

  return `${formatNumber(metric.value)} รายการ`
}

function metricHelper(metric: Store["reportCashFlowMetrics"][number]) {
  if (metric.id === "purchase-total") {
    return "ยอดซื้อในช่วงที่เลือก"
  }

  return "ความเคลื่อนไหวในช่วงที่เลือก"
}

function formatThaiDate(date: Date) {
  return new Intl.DateTimeFormat("th-TH-u-ca-buddhist", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date)
}

function formatThaiLongDate(date: Date) {
  return new Intl.DateTimeFormat("th-TH-u-ca-buddhist", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date)
}

function formatThaiTime(value: string) {
  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    return "-"
  }

  return new Intl.DateTimeFormat("th-TH", {
    timeZone: "Asia/Bangkok",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date)
}

function formatThaiDateRange(range: { from: Date; to: Date }) {
  if (notificationDayKey(range.from) === notificationDayKey(range.to)) {
    return formatThaiLongDate(range.from)
  }

  return `${formatThaiLongDate(range.from)} – ${formatThaiLongDate(range.to)}`
}

function formatIngredientPriceAttribution(
  ingredient: InventoryRow["ingredient"]
) {
  const actor =
    ingredient.lastPriceUpdatedBy?.name ||
    (ingredient.lastPriceSource === "migration" ? "นำเข้าระบบ" : "ยังไม่ระบุ")
  const branch = ingredient.lastPriceUpdatedBranch?.name
  const date = ingredient.lastPriceUpdatedAt
    ? new Intl.DateTimeFormat("th-TH-u-ca-buddhist", {
        timeZone: "Asia/Bangkok",
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      }).format(new Date(ingredient.lastPriceUpdatedAt))
    : "ยังไม่มีวันเวลา"

  return [
    `บันทึกโดย ${actor}`,
    branch ? `โรงเรียน ${branch}` : null,
    date,
  ]
    .filter(Boolean)
    .join(" · ")
}

function statusLabel(status: StockStatus) {
  if (status === "low") {
    return "ต่ำกว่าจุดสั่งซื้อ"
  }

  if (status === "watch") {
    return "เฝ้าระวัง"
  }

  return "พร้อมใช้"
}

function statusClassName(status: StockStatus) {
  if (status === "low") {
    return "border-red-200 bg-red-50 text-red-700"
  }

  if (status === "watch") {
    return "border-amber-200 bg-amber-50 text-amber-700"
  }

  return "border-emerald-200 bg-emerald-50 text-emerald-700"
}

function memberRoleLabel(role: MemberRole) {
  if (role === "owner") {
    return "เจ้าของระบบ"
  }

  if (role === "manager") {
    return "ผู้ดูแลระบบ"
  }

  return "พนักงาน"
}

function memberStatusLabel(status: MemberStatus) {
  if (status === "active") {
    return "ใช้งาน"
  }

  return "ระงับ"
}

function memberStatusClassName(status: MemberStatus) {
  if (status === "active") {
    return "border-emerald-200 bg-emerald-50 text-emerald-700"
  }

  return "border-red-200 bg-red-50 text-red-700"
}

function lineTotal(item: PurchaseItem) {
  return item.quantity * item.unitPrice
}

function isPurchaseItemComplete(item: PurchaseItem) {
  return Boolean(
    item.billName?.trim() &&
      item.ingredientId &&
      item.quantity > 0 &&
      item.unit.trim() &&
      item.unitPrice > 0
  )
}

function toNumber(value: string) {
  if (value.trim() === "") {
    return 0
  }

  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : 0
}

function normalizeSearch(value: string) {
  return value.trim().toLocaleLowerCase("th-TH")
}

function downloadCanvasPng(filename: string, canvas: HTMLCanvasElement) {
  const link = document.createElement("a")

  link.href = canvas.toDataURL("image/png")
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
}

function downloadBlob(filename: string, blob: Blob) {
  const url = window.URL.createObjectURL(blob)
  const link = document.createElement("a")

  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.URL.revokeObjectURL(url)
}

async function exportPurchaseOrderXlsx({
  branchName,
  items,
}: {
  branchName: string
  items: InventoryRow[]
}) {
  const exportedAt = new Date()
  const dateKey = exportedAt.toISOString().slice(0, 10)
  const workbook = new ExcelJS.Workbook()
  const worksheet = workbook.addWorksheet("Purchase Order", {
    views: [{ state: "frozen", ySplit: 5 }],
  })
  const border: Partial<ExcelJS.Borders> = {
    top: { style: "thin", color: { argb: "FFE2E8F0" } },
    left: { style: "thin", color: { argb: "FFE2E8F0" } },
    bottom: { style: "thin", color: { argb: "FFE2E8F0" } },
    right: { style: "thin", color: { argb: "FFE2E8F0" } },
  }

  workbook.creator = "timetoeat"
  workbook.created = exportedAt
  worksheet.columns = [
    { key: "index", width: 8 },
    { key: "ingredient", width: 30 },
    { key: "supplier", width: 24 },
    { key: "onHand", width: 16 },
    { key: "suggested", width: 16 },
    { key: "unitPrice", width: 16 },
    { key: "total", width: 16 },
  ]

  worksheet.mergeCells("A1:G1")
  worksheet.getCell("A1").value = "ใบสั่งซื้อวัตถุดิบ"
  worksheet.getCell("A1").font = {
    bold: true,
    size: 20,
    color: { argb: "FF0F172A" },
  }
  worksheet.getCell("A1").alignment = { vertical: "middle" }
  worksheet.getRow(1).height = 34
  worksheet.getCell("A2").value = "สาขา"
  worksheet.getCell("B2").value = branchName || "-"
  worksheet.getCell("A3").value = "วันที่"
  worksheet.getCell("B3").value = formatThaiDate(exportedAt)
  worksheet.getCell("F3").value = "รวมประมาณการ"
  worksheet.getCell("G3").value = {
    formula: `SUM(G6:G${Math.max(5, items.length + 5)})`,
    result: items.reduce(
      (total, item) =>
        total + item.suggestedPurchaseQuantity * item.ingredient.defaultPrice,
      0
    ),
  }
  worksheet.getCell("G3").numFmt = '"฿"#,##0'

  for (const address of ["A2", "A3", "F3"]) {
    worksheet.getCell(address).font = { bold: true, color: { argb: "FF475569" } }
  }

  worksheet.addRow([])
  worksheet.addRow([
    "ลำดับ",
    "วัตถุดิบ",
    "ซัพพลายเออร์",
    "คงเหลือ",
    "ควรซื้อ",
    "ราคาต่อหน่วย",
    "รวม",
  ])
  worksheet.getRow(5).eachCell((cell) => {
    cell.font = { bold: true, color: { argb: "FF0F172A" } }
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FFF1F5F9" },
    }
    cell.border = border
    cell.alignment = { vertical: "middle", horizontal: "center" }
  })

  items.forEach((item, index) => {
    const rowNumber = index + 6
    const row = worksheet.addRow([
      index + 1,
      item.ingredient.name,
      item.ingredient.supplier,
      item.onHand,
      item.suggestedPurchaseQuantity,
      item.ingredient.defaultPrice,
      {
        formula: `E${rowNumber}*F${rowNumber}`,
        result: item.suggestedPurchaseQuantity * item.ingredient.defaultPrice,
      },
    ])

    row.eachCell((cell) => {
      cell.border = border
      cell.alignment = { vertical: "middle" }
    })
    row.getCell(1).alignment = { horizontal: "center", vertical: "middle" }
    for (const column of [4, 5, 6, 7]) {
      row.getCell(column).alignment = { horizontal: "right", vertical: "middle" }
    }
    row.getCell(4).numFmt = "#,##0.##"
    row.getCell(5).numFmt = "#,##0.##"
    row.getCell(6).numFmt = '"฿"#,##0'
    row.getCell(7).numFmt = '"฿"#,##0'
  })

  const totalRow = worksheet.addRow([
    "",
    "",
    "",
    "",
    "",
    "รวมประมาณการ",
    {
      formula: `SUM(G6:G${Math.max(5, items.length + 5)})`,
      result: items.reduce(
        (total, item) =>
          total + item.suggestedPurchaseQuantity * item.ingredient.defaultPrice,
        0
      ),
    },
  ])
  totalRow.eachCell((cell) => {
    cell.font = { bold: true }
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FFF8FAFC" },
    }
    cell.border = border
    cell.alignment = { horizontal: "right", vertical: "middle" }
  })
  totalRow.getCell(7).numFmt = '"฿"#,##0'

  worksheet.autoFilter = {
    from: "A5",
    to: `G${Math.max(5, items.length + 5)}`,
  }

  const buffer = await workbook.xlsx.writeBuffer()
  const bytes = new Uint8Array(buffer)
  const copy = new ArrayBuffer(bytes.byteLength)
  new Uint8Array(copy).set(bytes)

  downloadBlob(
    `timetoeat-purchase-order-${dateKey}.xlsx`,
    new Blob([copy], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    })
  )
}

function exportPurchaseOrderPng({
  branchName,
  items,
}: {
  branchName: string
  items: InventoryRow[]
}) {
  const exportedAt = new Date()
  const dateKey = exportedAt.toISOString().slice(0, 10)
  const width = 1200
  const rowHeight = 56
  const height = 270 + items.length * rowHeight
  const scale = 2
  const canvas = document.createElement("canvas")
  const context = canvas.getContext("2d")

  if (!context) {
    return
  }

  const drawingContext: CanvasRenderingContext2D = context

  canvas.width = width * scale
  canvas.height = height * scale
  canvas.style.width = `${width}px`
  canvas.style.height = `${height}px`
  drawingContext.scale(scale, scale)

  function text(
    value: string,
    x: number,
    y: number,
    options: {
      align?: CanvasTextAlign
      color?: string
      font?: string
      maxWidth?: number
    } = {}
  ) {
    drawingContext.textAlign = options.align ?? "left"
    drawingContext.fillStyle = options.color ?? "#0f172a"
    drawingContext.font = options.font ?? "16px Arial, sans-serif"

    if (options.maxWidth) {
      let nextValue = value

      while (
        nextValue.length > 1 &&
        drawingContext.measureText(nextValue).width > options.maxWidth
      ) {
        nextValue = `${nextValue.slice(0, -2)}…`
      }

      drawingContext.fillText(nextValue, x, y)
      return
    }

    drawingContext.fillText(value, x, y)
  }

  const total = items.reduce(
    (sum, item) =>
      sum + item.suggestedPurchaseQuantity * item.ingredient.defaultPrice,
    0
  )

  context.fillStyle = "#ffffff"
  context.fillRect(0, 0, width, height)
  context.fillStyle = "#f8fafc"
  context.fillRect(0, 0, width, 160)
  context.strokeStyle = "#cbd5e1"
  context.lineWidth = 1
  context.strokeRect(32, 32, width - 64, height - 64)

  text("ใบสั่งซื้อวัตถุดิบ", 64, 78, {
    font: "700 30px Arial, sans-serif",
  })
  text(`สาขา: ${branchName || "-"}`, 64, 112, {
    color: "#475569",
    font: "16px Arial, sans-serif",
  })
  text(`วันที่: ${formatThaiDate(exportedAt)}`, width - 64, 78, {
    align: "right",
    color: "#475569",
    font: "16px Arial, sans-serif",
  })
  text(`รวมประมาณการ ${formatCurrency(total)}`, width - 64, 118, {
    align: "right",
    font: "700 22px Arial, sans-serif",
  })

  const tableTop = 190
  const columns = [64, 120, 410, 620, 760, 900, 1068]
  const headers = [
    "#",
    "วัตถุดิบ",
    "ซัพพลายเออร์",
    "คงเหลือ",
    "ควรซื้อ",
    "ราคาต่อหน่วย",
    "รวม",
  ]

  context.fillStyle = "#f1f5f9"
  context.fillRect(48, tableTop - 36, width - 96, 44)
  headers.forEach((header, index) => {
    text(header, columns[index], tableTop - 9, {
      align: index === 0 ? "center" : index >= 3 ? "right" : "left",
      color: "#334155",
      font: "700 14px Arial, sans-serif",
    })
  })

  items.forEach((item, index) => {
    const y = tableTop + index * rowHeight

    context.strokeStyle = "#e2e8f0"
    context.beginPath()
    context.moveTo(48, y + 8)
    context.lineTo(width - 48, y + 8)
    context.stroke()

    text(String(index + 1), columns[0], y + 41, { align: "center" })
    text(item.ingredient.name, columns[1], y + 31, {
      font: "700 16px Arial, sans-serif",
      maxWidth: 260,
    })
    text(item.ingredient.category, columns[1], y + 51, {
      color: "#64748b",
      font: "13px Arial, sans-serif",
      maxWidth: 260,
    })
    text(item.ingredient.supplier, columns[2], y + 41, { maxWidth: 170 })
    text(
      `${formatNumber(item.onHand)} ${item.ingredient.unit}`,
      columns[3],
      y + 41,
      { align: "right" }
    )
    text(
      `${formatNumber(item.suggestedPurchaseQuantity)} ${item.ingredient.unit}`,
      columns[4],
      y + 41,
      { align: "right", font: "700 16px Arial, sans-serif" }
    )
    text(formatCurrency(item.ingredient.defaultPrice), columns[5], y + 41, {
      align: "right",
    })
    text(
      formatCurrency(
        item.suggestedPurchaseQuantity * item.ingredient.defaultPrice
      ),
      columns[6],
      y + 41,
      { align: "right", font: "700 16px Arial, sans-serif" }
    )
  })

  const totalY = tableTop + items.length * rowHeight + 36
  context.fillStyle = "#f8fafc"
  context.fillRect(48, totalY - 28, width - 96, 48)
  text("รวมประมาณการ", columns[5], totalY + 2, {
    align: "right",
    font: "700 18px Arial, sans-serif",
  })
  text(formatCurrency(total), columns[6], totalY + 2, {
    align: "right",
    font: "700 20px Arial, sans-serif",
  })

  downloadCanvasPng(`timetoeat-purchase-order-${dateKey}.png`, canvas)
}

export function EasyReceiptLogin() {
  const store = useEasyReceipt()
  const router = useRouter()

  useEffect(() => {
    if (store.isAuthReady && store.currentMember) {
      router.replace("/portal/purchase")
    }
  }, [router, store.currentMember, store.isAuthReady])

  if (!store.isAuthReady || store.currentMember) {
    return <AuthLoadingScreen />
  }

  return (
    <LoginView
      store={store}
      onLoginSuccess={() => {
        router.replace("/portal/purchase")
      }}
    />
  )
}

export function EasyReceiptApp() {
  return <EasyReceiptPortalPage activeView="purchase" />
}

export function EasyReceiptPortalPage({
  activeView,
  children,
}: {
  activeView: ViewId
  children?: ReactNode
}) {
  const store = useEasyReceipt()
  const { isSidebarCollapsed, toggleSidebar } = useEasyReceiptLayout()
  const router = useRouter()

  useEffect(() => {
    if (store.isAuthReady && !store.currentMember) {
      router.replace("/")
    }
  }, [router, store.currentMember, store.isAuthReady])

  useEffect(() => {
    if (!store.isAuthReady || !store.currentMember) {
      return
    }

    const fallbackItem = visibleNavItems(store.currentMember)[0]

    if (
      fallbackItem &&
      !canAccessView(activeView, store.currentMember)
    ) {
      router.replace(fallbackItem.href)
    }
  }, [activeView, router, store.currentMember, store.isAuthReady])

  if (!store.isAuthReady || !store.currentMember) {
    return <AuthLoadingScreen />
  }

  function handleLogout() {
    store.logout()
    router.replace("/")
  }

  const memberCanAccessMembers = canAccessMemberManagement(store.currentMember)
  const memberCanAccessReports = canAccessReports(store.currentMember)
  const memberCanAccessBudgets =
    isBudgetManagementPageEnabled &&
    canAccessBudgetManagement(store.currentMember)
  const memberCanAccessBranches = canAccessBranchManagement(store.currentMember)
  const currentNavItems = visibleNavItems(store.currentMember)
  const activeViewIsAllowed = canAccessView(activeView, store.currentMember)
  const activeItem =
    currentNavItems.find((item) => item.id === activeView) ?? currentNavItems[0]

  if (!activeItem) {
    return (
      <div className="min-h-screen bg-[var(--app-bg)] p-4 text-foreground">
        <div className="mx-auto flex min-h-[60vh] max-w-md items-center">
          <div className="rounded-lg border border-border bg-background p-4 text-sm text-muted-foreground">
            บัญชีนี้ยังไม่มีสิทธิ์มองเห็นเมนูใด ๆ กรุณาติดต่อผู้ดูแลระบบ
          </div>
        </div>
      </div>
    )
  }

  const ActiveIcon = activeItem.icon

  return (
    <div className="min-h-screen bg-[var(--app-bg)] text-foreground">
      <div className="mx-auto flex min-h-screen w-full max-w-[1440px]">
        <DesktopSidebar
          activeView={activeView}
          currentMember={store.currentMember}
          isCollapsed={isSidebarCollapsed}
          onToggle={toggleSidebar}
          onLogout={handleLogout}
        />

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-50 isolate border-b border-border/70 bg-background">
            <div className="flex min-h-16 items-center gap-3 px-4 sm:px-6 lg:px-8">
              <div
                className={cn(
                  "flex size-11 shrink-0 items-center justify-center rounded-lg border",
                  activeItem.color,
                  activeView === "stock-check" && "max-[360px]:hidden"
                )}
              >
                <ActiveIcon className="size-5" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium text-muted-foreground">
                  timetoeat System
                </p>
                <h1 className="truncate text-lg font-semibold sm:text-xl">
                  {activeItem.label}
                </h1>
              </div>

              <NotificationSheet store={store} />

              <div className="hidden min-w-0 items-center gap-2 rounded-lg border border-border bg-muted/50 px-3 py-2 lg:flex">
                <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-background">
                  <UserRound className="size-4 text-sky-700" />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">
                    {store.currentMember.name}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {memberRoleLabel(store.currentMember.role)}
                  </p>
                </div>
              </div>

              <Tooltip>
                <TooltipTrigger
                  render={
                    <Button
                      variant="outline"
                      size="icon-lg"
                      className="h-11 w-11"
                      onClick={handleLogout}
                    />
                  }
                >
                  <LogOut className="size-5" />
                  <span className="sr-only">ออกจากระบบ</span>
                </TooltipTrigger>
                <TooltipContent>ออกจากระบบ</TooltipContent>
              </Tooltip>

              <BranchSwitcher store={store} />
            </div>
          </header>

          <main className="relative z-0 isolate flex-1 px-4 py-5 pb-28 sm:px-6 lg:px-8 lg:pb-8">
            {!activeViewIsAllowed ? (
              <div className="rounded-lg border border-border bg-background p-4 text-sm text-muted-foreground">
                กำลังนำทางไปยังเมนูที่บัญชีนี้มีสิทธิ์ใช้งาน
              </div>
            ) : (
              children ?? (
                <>
                  {activeView === "dashboard" && isDashboardPageEnabled && (
                    <DashboardView store={store} />
                  )}
                  {activeView === "purchase" && <PurchaseView store={store} />}
                  {activeView === "usage" && <UsageView store={store} />}
                  {activeView === "stock" && <StockView store={store} />}
                  {activeView === "stock-check" && <StockCheckView store={store} />}
                  {activeView === "recipes" && <RecipesView store={store} />}
                  {activeView === "reports" && memberCanAccessReports && (
                    <ReportsView store={store} />
                  )}
                  {activeView === "budgets" && memberCanAccessBudgets && (
                    <BudgetsView store={store} />
                  )}
                  {activeView === "branches" && memberCanAccessBranches && (
                    <BranchesView store={store} />
                  )}
                  {activeView === "members" && memberCanAccessMembers && (
                    <MembersView store={store} />
                  )}
                </>
              )
            )}
          </main>
        </div>
      </div>

      <MobileBottomNav activeView={activeView} currentMember={store.currentMember} />
    </div>
  )
}

function AuthLoadingScreen() {
  return (
    <main className="fixed inset-0 z-50 flex min-h-screen items-center justify-center bg-background/80 px-4 text-foreground backdrop-blur-md">
      <LoaderCircle className="size-10 animate-spin text-primary" />
      <span className="sr-only">กำลังตรวจสอบสิทธิ์</span>
    </main>
  )
}

type Store = EasyReceiptStore
type SavedPurchaseRow = {
  purchase: Store["savedPurchasesForDate"][number]
  item: Store["savedPurchasesForDate"][number]["items"][number]
}
type SavedPurchaseSupplierGroup = {
  supplier: string
  total: number
  rows: SavedPurchaseRow[]
}
type SavedPurchaseBillGroup = {
  purchaseId: string
  billName: string
  receiptImagePath: string | null
  total: number
  rows: SavedPurchaseRow[]
  supplierGroups: SavedPurchaseSupplierGroup[]
}
type UsageHistoryMovement = Store["usageMovements"][number]
type UsageHistorySupplierGroup = {
  supplier: string
  movements: UsageHistoryMovement[]
}
type UsageHistoryGroup = {
  id: string
  name: string
  receiptImagePath: string | null
  movements: UsageHistoryMovement[]
  supplierGroups: UsageHistorySupplierGroup[]
}

type HistoryExportSelection = {
  dateKey: string
  excludedGroupIds: Set<string>
}

function HistoryExportCheckbox({
  checked,
  indeterminate = false,
  label,
  showLabel = false,
  onChange,
}: {
  checked: boolean
  indeterminate?: boolean
  label: string
  showLabel?: boolean
  onChange: (checked: boolean) => void
}) {
  const inputRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    if (inputRef.current) {
      inputRef.current.indeterminate = indeterminate
    }
  }, [indeterminate])

  return (
    <label className="inline-flex min-h-9 cursor-pointer items-center gap-2 rounded-md px-1.5 text-sm font-medium text-foreground focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2">
      <input
        ref={inputRef}
        type="checkbox"
        checked={checked}
        className="size-4 shrink-0 cursor-pointer accent-sky-600"
        aria-label={label}
        onChange={(event) => onChange(event.currentTarget.checked)}
      />
      {showLabel && <span>{label}</span>}
    </label>
  )
}

function PermanentDeleteDialog({
  open,
  title,
  itemName,
  consequence,
  description = "การดำเนินการนี้ไม่สามารถย้อนกลับได้",
  confirmLabel = "ลบถาวร",
  error = "",
  isDeleting,
  onOpenChange,
  onConfirm,
}: {
  open: boolean
  title: string
  itemName: string
  consequence: string
  description?: string
  confirmLabel?: string
  error?: string
  isDeleting: boolean
  onOpenChange: (open: boolean) => void
  onConfirm: () => void
}) {
  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!isDeleting) {
          onOpenChange(nextOpen)
        }
      }}
    >
      <DialogContent className="w-[calc(100vw-2rem)] max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <div className="px-4">
          <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-900">
            <div className="font-semibold">{itemName}</div>
            <p className="mt-1 leading-relaxed">{consequence}</p>
          </div>
          {error && (
            <div
              role="alert"
              className="mt-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800"
            >
              {error}
            </div>
          )}
        </div>
        <DialogFooter className="grid grid-cols-1 gap-2 p-4 pt-2 min-[390px]:grid-cols-2">
          <Button
            type="button"
            variant="outline"
            className="h-11 w-full"
            onClick={() => onOpenChange(false)}
            disabled={isDeleting}
          >
            ยกเลิก
          </Button>
          <Button
            type="button"
            variant="destructive"
            className="h-11 w-full"
            onClick={onConfirm}
            disabled={isDeleting}
          >
            {isDeleting ? (
              <LoaderCircle className="size-4 animate-spin" />
            ) : (
              <Trash2 className="size-4" />
            )}
            {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

type WidgetPosition = { right: number; bottom: number }
type DropdownPosition = {
  left: number
  top: number
  width: number
  maxHeight: number
}
const maxStockOutPhotoSize = 5 * 1024 * 1024
const customUsageReasonsKey = "easyreceipt.customUsageReasons"
const dropdownViewportPadding = 8
const dropdownGap = 4
const desktopLayoutMediaQuery = "(min-width: 640px)"

function subscribeToDesktopLayout(callback: () => void) {
  const mediaQuery = window.matchMedia(desktopLayoutMediaQuery)
  mediaQuery.addEventListener("change", callback)

  return () => mediaQuery.removeEventListener("change", callback)
}

function getDesktopLayoutSnapshot() {
  return window.matchMedia(desktopLayoutMediaQuery).matches
}

function getServerDesktopLayoutSnapshot() {
  return false
}

function useDesktopLayout() {
  return useSyncExternalStore(
    subscribeToDesktopLayout,
    getDesktopLayoutSnapshot,
    getServerDesktopLayoutSnapshot
  )
}

function clampNumber(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max)
}

function measureDropdownBelow(
  anchor: HTMLElement,
  {
    desktopMinWidth,
    maxHeight,
    minHeight,
  }: {
    desktopMinWidth: number
    maxHeight: number
    minHeight: number
  }
): DropdownPosition {
  const rect = anchor.getBoundingClientRect()
  const visualViewport = window.visualViewport
  const viewportLeft = visualViewport?.offsetLeft ?? 0
  const viewportTop = visualViewport?.offsetTop ?? 0
  const viewportWidth = visualViewport?.width ?? window.innerWidth
  const viewportHeight = visualViewport?.height ?? window.innerHeight
  const viewportRight = viewportLeft + viewportWidth
  const viewportBottom = viewportTop + viewportHeight
  const dropdownWidth = Math.max(
    rect.width,
    viewportWidth < 640 ? rect.width : desktopMinWidth
  )
  const dropdownTop = viewportTop + rect.bottom + dropdownGap
  const availableBelow = Math.max(
    0,
    viewportBottom - dropdownTop - dropdownViewportPadding
  )
  const resolvedMaxHeight =
    availableBelow >= minHeight
      ? Math.min(maxHeight, availableBelow)
      : availableBelow
  const maxLeft = Math.max(
    viewportLeft + dropdownViewportPadding,
    viewportRight - dropdownWidth - dropdownViewportPadding
  )

  return {
    left: clampNumber(
      viewportLeft + rect.left,
      viewportLeft + dropdownViewportPadding,
      maxLeft
    ),
    top: dropdownTop,
    width: dropdownWidth,
    maxHeight: resolvedMaxHeight,
  }
}

function useAnchoredDropdownPosition({
  isOpen,
  desktopMinWidth = 320,
  maxHeight = 320,
  minHeight = 120,
}: {
  isOpen: boolean
  desktopMinWidth?: number
  maxHeight?: number
  minHeight?: number
}) {
  const inputAnchorRef = useRef<HTMLDivElement | null>(null)
  const [dropdownPosition, setDropdownPosition] =
    useState<DropdownPosition | null>(null)
  const updateDropdownPosition = useCallback(() => {
    const anchor = inputAnchorRef.current

    if (!anchor || typeof window === "undefined") {
      setDropdownPosition(null)
      return null
    }

    const nextPosition = measureDropdownBelow(anchor, {
      desktopMinWidth,
      maxHeight,
      minHeight,
    })

    setDropdownPosition(nextPosition)
    return nextPosition
  }, [desktopMinWidth, maxHeight, minHeight])

  useLayoutEffect(() => {
    if (!isOpen) {
      return
    }

    updateDropdownPosition()

    const animationFrame = window.requestAnimationFrame(updateDropdownPosition)
    const delayedAnimationFrame = window.setTimeout(updateDropdownPosition, 250)
    const visualViewport = window.visualViewport

    window.addEventListener("resize", updateDropdownPosition)
    window.addEventListener("scroll", updateDropdownPosition, true)
    visualViewport?.addEventListener("resize", updateDropdownPosition)
    visualViewport?.addEventListener("scroll", updateDropdownPosition)

    return () => {
      window.cancelAnimationFrame(animationFrame)
      window.clearTimeout(delayedAnimationFrame)
      window.removeEventListener("resize", updateDropdownPosition)
      window.removeEventListener("scroll", updateDropdownPosition, true)
      visualViewport?.removeEventListener("resize", updateDropdownPosition)
      visualViewport?.removeEventListener("scroll", updateDropdownPosition)
    }
  }, [isOpen, updateDropdownPosition])

  return { inputAnchorRef, dropdownPosition, updateDropdownPosition }
}

function FreezableTable({
  className,
  onClick,
  onKeyDown,
  style,
  ...props
}: Parameters<typeof Table>[0]) {
  const [frozenColumn, setFrozenColumn] = useState<number | null>(null)

  function toggleFrozenColumn(target: EventTarget | null) {
    if (!(target instanceof Element)) {
      return
    }

    const header = target.closest("th")

    if (!(header instanceof HTMLTableCellElement)) {
      return
    }

    const label = header.textContent?.trim()

    if (!label || header.dataset.freezeDisabled === "true") {
      return
    }

    const nextColumn = header.cellIndex + 1
    setFrozenColumn((current) => {
      const nextFrozenColumn = current === nextColumn ? null : nextColumn
      return nextFrozenColumn
    })
  }

  return (
    <Table
      {...props}
      data-frozen-column={frozenColumn ?? undefined}
      className={cn("freezable-table", className)}
      style={style}
      onClick={(event: ReactMouseEvent<HTMLTableElement>) => {
        onClick?.(event)

        if (!event.defaultPrevented) {
          toggleFrozenColumn(event.target)
        }
      }}
      onKeyDown={(event: ReactKeyboardEvent<HTMLTableElement>) => {
        onKeyDown?.(event)

        if (
          !event.defaultPrevented &&
          (event.key === "Enter" || event.key === " ")
        ) {
          toggleFrozenColumn(event.target)
        }
      }}
    />
  )
}

function loadCustomUsageReasons() {
  if (typeof window === "undefined") {
    return []
  }

  try {
    const storedReasons = JSON.parse(
      window.localStorage.getItem(customUsageReasonsKey) ?? "[]"
    ) as unknown

    if (!Array.isArray(storedReasons)) {
      return []
    }

    return storedReasons
      .filter((reason): reason is string => typeof reason === "string")
      .map((reason) => reason.trim())
      .filter(Boolean)
  } catch {
    return []
  }
}

type WidgetDragState = {
  pointerId: number
  startX: number
  startY: number
  offsetX: number
  offsetY: number
  width: number
  height: number
  moved: boolean
}

function LoginView({
  store,
  onLoginSuccess,
}: {
  store: Store
  onLoginSuccess: () => void
}) {
  const [username, setUsername] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState("")

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError("")
    const ok = await store.login(username, password)

    if (!ok) {
      setError("ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง หรือบัญชีไม่ได้เปิดใช้งาน")
      return
    }

    setError("")
    onLoginSuccess()
  }

  return (
    <main className="min-h-screen bg-[var(--app-bg)] px-4 py-6 text-foreground sm:px-6 lg:px-8">
      <div className="mx-auto flex min-h-[calc(100vh-3rem)] w-full max-w-xl flex-col justify-center">
        <section className="w-full rounded-lg border border-border bg-background p-5 sm:p-6">
          <div className="mb-6 flex items-center gap-3">
            <div className="flex size-12 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <ReceiptText className="size-6" />
            </div>
            <div>
              <p className="text-xl font-semibold">timetoeat</p>
              <p className="text-sm text-muted-foreground">
                เข้าสู่ระบบจัดการใบซื้อและคลังวัตถุดิบ
              </p>
            </div>
          </div>

          <form className="space-y-4" onSubmit={handleSubmit}>
            <div>
              <Label className="mb-2 block">ชื่อผู้ใช้</Label>
              <div className="relative">
                <UserRound className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  type="text"
                  className="h-12 pl-9"
                  value={username}
                  onChange={(event) => setUsername(event.target.value)}
                  autoComplete="username"
                />
              </div>
            </div>

            <div>
              <Label className="mb-2 block">รหัสผ่าน</Label>
              <div className="relative">
                <KeyRound className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  type="password"
                  className="h-12 pl-9"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  autoComplete="current-password"
                />
              </div>
            </div>

            {error && (
              <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                {error}
              </div>
            )}

            <Button
              type="submit"
              className="h-12 w-full"
              disabled={store.isLoginPending}
            >
              {store.isLoginPending ? (
                <LoaderCircle className="size-4 animate-spin" />
              ) : (
                <LogIn className="size-4" />
              )}
              เข้าสู่ระบบ
            </Button>
          </form>

        </section>

        <footer
          className="mt-4 px-3 text-center text-[0.6875rem] leading-relaxed text-muted-foreground sm:text-xs"
          aria-label="ข้อมูลลิขสิทธิ์และเวอร์ชันระบบ"
        >
          <p className="font-medium">
            © TIMETOEAT COMPANY LIMITED, 2026 ALL RIGHTS RESERVED
          </p>
          <div className="mt-0.5 flex flex-wrap items-center justify-center gap-x-2 gap-y-1">
            <p>VERSION {appVersion}</p>
            <span aria-hidden="true">•</span>
            <Link
              href="/manual"
              className="inline-flex items-center gap-1 font-medium text-primary underline-offset-2 hover:underline focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <BookOpen className="size-3.5" />
              คู่มือการใช้งาน
            </Link>
          </div>
        </footer>
      </div>
    </main>
  )
}

function DesktopSidebar({
  activeView,
  currentMember,
  isCollapsed,
  onToggle,
  onLogout,
}: {
  activeView: ViewId
  currentMember: Store["currentMember"]
  isCollapsed: boolean
  onToggle: () => void
  onLogout: () => void
}) {
  return (
    <aside
      id="desktop-sidebar"
      className={cn(
        "hidden shrink-0 border-r border-border/70 bg-background py-5 transition-[width,padding] duration-200 ease-out motion-reduce:transition-none lg:block",
        isCollapsed ? "w-20 px-3" : "w-72 px-4"
      )}
    >
      <div
        className={cn(
          "mb-7 flex items-center gap-3",
          isCollapsed && "flex-col gap-2"
        )}
      >
        <div className="flex size-12 items-center justify-center rounded-lg bg-primary text-primary-foreground">
          <ReceiptText className="size-6" />
        </div>
        <div className={cn("min-w-0", isCollapsed && "hidden")}>
          <p className="text-xl font-semibold">timetoeat</p>
          <p className="text-sm text-muted-foreground">Purchase & Stock</p>
        </div>
        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                variant="ghost"
                size="icon"
                className={cn("shrink-0", !isCollapsed && "ml-auto")}
                aria-controls="desktop-sidebar"
                aria-expanded={!isCollapsed}
                aria-label={isCollapsed ? "ขยายแถบเมนู" : "พับแถบเมนู"}
                onClick={onToggle}
              />
            }
          >
            {isCollapsed ? (
              <PanelLeftOpen className="size-5" />
            ) : (
              <PanelLeftClose className="size-5" />
            )}
          </TooltipTrigger>
          <TooltipContent side="right">
            {isCollapsed ? "ขยายแถบเมนู" : "พับแถบเมนู"}
          </TooltipContent>
        </Tooltip>
      </div>

      <nav className="space-y-2">
        {visibleNavItems(currentMember).map((item) => {
          const Icon = item.icon
          const isActive = activeView === item.id

          const link = (
            <Link
              className={cn(
                buttonVariants({
                  variant: isActive ? "secondary" : "ghost",
                  className: cn(
                    "w-full gap-3 text-left",
                    isCollapsed
                      ? "h-12 justify-center px-0 py-0"
                      : "h-auto min-h-14 justify-start px-3 py-3"
                  ),
                }),
                isActive && "bg-muted"
              )}
              href={item.href}
              aria-label={isCollapsed ? item.label : undefined}
            >
              <span
                className={cn(
                  "flex size-9 shrink-0 items-center justify-center rounded-lg border",
                  item.color
                )}
              >
                <Icon className="size-4" />
              </span>
              {!isCollapsed && (
                <span className="min-w-0">
                  <span className="block text-sm font-semibold">{item.label}</span>
                  <span className="block whitespace-normal text-xs text-muted-foreground">
                    {item.description}
                  </span>
                </span>
              )}
            </Link>
          )

          return isCollapsed ? (
            <Tooltip key={item.id}>
              <TooltipTrigger render={link} />
              <TooltipContent side="right">{item.label}</TooltipContent>
            </Tooltip>
          ) : (
            <Fragment key={item.id}>{link}</Fragment>
          )
        })}
      </nav>

      <Separator className="my-5" />

      {currentMember && (
        <div
          className={cn(
            "mb-5 rounded-lg border border-sky-200 bg-sky-50 text-sky-950",
            isCollapsed ? "flex flex-col items-center gap-2 p-2" : "p-3"
          )}
        >
          <Tooltip>
            <TooltipTrigger
              render={
                <div
                  className={cn(
                    "flex items-center gap-2",
                    !isCollapsed && "mb-3 w-full"
                  )}
                />
              }
            >
              <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-background">
                <ShieldCheck className="size-4 text-sky-700" />
              </div>
              {!isCollapsed && (
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">
                    {currentMember.name}
                  </p>
                  <p className="truncate text-xs text-sky-700">
                    {memberRoleLabel(currentMember.role)}
                  </p>
                </div>
              )}
            </TooltipTrigger>
            {isCollapsed && (
              <TooltipContent side="right">
                {currentMember.name} · {memberRoleLabel(currentMember.role)}
              </TooltipContent>
            )}
          </Tooltip>
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  variant="outline"
                  size={isCollapsed ? "icon" : "default"}
                  className={cn(
                    "h-10 bg-background",
                    isCollapsed ? "w-10" : "w-full"
                  )}
                  aria-label={isCollapsed ? "ออกจากระบบ" : undefined}
                  onClick={onLogout}
                />
              }
            >
              <LogOut className="size-4" />
              {!isCollapsed && "ออกจากระบบ"}
            </TooltipTrigger>
            {isCollapsed && (
              <TooltipContent side="right">ออกจากระบบ</TooltipContent>
            )}
          </Tooltip>
        </div>
      )}

    </aside>
  )
}

function MobileBottomNav({
  activeView,
  currentMember,
}: {
  activeView: ViewId
  currentMember: Store["currentMember"]
}) {
  const items = visibleNavItems(currentMember)
  const [moreOpen, setMoreOpen] = useState(false)
  const priority: ViewId[] = ["purchase", "usage", "stock-check", "stock"]
  const mainItems = items.length <= 5
    ? items
    : [...items.filter((item) => priority.includes(item.id)), ...items.filter((item) => !priority.includes(item.id))].slice(0, 4)
  const moreItems = items.filter((item) => !mainItems.includes(item))
  const moreIsActive = moreItems.some((item) => item.id === activeView)

  return (
    <nav aria-label="เมนูหลักบนโทรศัพท์" className="fixed inset-x-0 bottom-0 z-40 border-t border-border/70 bg-background px-2 pt-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] lg:hidden">
      <div className="mx-auto grid max-w-lg grid-flow-col auto-cols-fr gap-1">
        {mainItems.map((item) => {
          const Icon = item.icon
          const isActive = activeView === item.id

          return (
            <Link
              key={item.id}
              className={cn(
                buttonVariants({
                  variant: isActive ? "secondary" : "ghost",
                  className: "h-14 min-w-0 flex-col gap-1 px-1 text-[0.72rem]",
                }),
                isActive && "bg-muted text-foreground"
              )}
              href={item.href}
              aria-current={isActive ? "page" : undefined}
            >
              <Icon className="size-5" />
              <span className="truncate">{item.shortLabel}</span>
            </Link>
          )
        })}
        {moreItems.length > 0 && (
          <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
            <SheetTrigger render={<Button variant={moreIsActive ? "secondary" : "ghost"} className="h-14 min-w-0 flex-col gap-1 px-1 text-[0.72rem]" />}>
              <MoreHorizontal className="size-5" />
              <span>เพิ่มเติม</span>
            </SheetTrigger>
            <SheetContent side="bottom" showCloseButton={false} className="max-h-[80dvh] overflow-y-auto rounded-t-xl pb-[env(safe-area-inset-bottom)]">
              <SheetHeader><SheetTitle className="text-lg">เมนูเพิ่มเติม</SheetTitle><SheetDescription>เลือกหน้าที่ต้องการใช้งาน</SheetDescription></SheetHeader>
              <div className="space-y-2 px-4 pb-4">
                {moreItems.map((item) => {
                  const Icon = item.icon
                  return <Link key={item.id} href={item.href} aria-current={activeView === item.id ? "page" : undefined} onClick={() => setMoreOpen(false)} className={cn(buttonVariants({ variant: activeView === item.id ? "secondary" : "ghost" }), "h-14 w-full justify-start gap-3 px-4 text-base")}><Icon className="size-5" />{item.label}</Link>
                })}
                <SheetClose render={<Button variant="outline" className="h-12 w-full text-base" />}>ปิดเมนู</SheetClose>
              </div>
            </SheetContent>
          </Sheet>
        )}
      </div>
    </nav>
  )
}

type NotificationFilter = "all" | "inventory" | "system"

function isInventoryNotification(notification: SystemNotification) {
  return (
    notification.type === "purchase_received" ||
    notification.type === "usage_out" ||
    notification.type === "inventory_updated"
  )
}

function notificationDayKey(value: string | Date) {
  const date = typeof value === "string" ? new Date(value) : value

  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Bangkok",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date)
}

function notificationDayLabel(value: string) {
  const today = notificationDayKey(new Date())
  const yesterday = notificationDayKey(new Date(Date.now() - 24 * 60 * 60 * 1000))

  if (value === today) {
    return "วันนี้"
  }

  if (value === yesterday) {
    return "เมื่อวาน"
  }

  return new Intl.DateTimeFormat("th-TH-u-ca-buddhist", {
    timeZone: "Asia/Bangkok",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(`${value}T12:00:00+07:00`))
}

const notificationChangeLabels: Record<string, string> = {
  name: "ชื่อวัตถุดิบ",
  category: "หมวดหมู่",
  unit: "หน่วย",
  supplier: "ซัพพลายเออร์",
  defaultPrice: "ราคาตลาด/หน่วย",
  onHand: "คงเหลือ",
  reorderPoint: "จุดสั่งซื้อ",
  costPerUnit: "ต้นทุน/หน่วย",
}

function notificationChangeValue(change: NotificationChange, value: unknown) {
  if (change.field === "defaultPrice" || change.field === "costPerUnit") {
    const number = Number(value)
    return Number.isFinite(number) ? formatCurrency(number) : String(value ?? "")
  }

  return String(value ?? "")
}

function NotificationEventRow({
  notification,
}: {
  notification: SystemNotification
}) {
  const [expanded, setExpanded] = useState(false)
  const items = notification.metadata.items ?? []
  const changes = notification.metadata.changes ?? []
  const expandable = items.length > 0 || changes.length > 0
  const config =
    notification.type === "purchase_received"
      ? { icon: Plus, className: "bg-emerald-50 text-emerald-700" }
      : notification.type === "usage_out"
        ? { icon: Minus, className: "bg-sky-50 text-sky-700" }
        : notification.type === "inventory_updated"
          ? { icon: Pencil, className: "bg-amber-50 text-amber-700" }
          : notification.type === "auth_logout"
            ? { icon: LogOut, className: "bg-slate-100 text-slate-700" }
            : { icon: LogIn, className: "bg-cyan-50 text-cyan-700" }
  const Icon = config.icon

  return (
    <div className="bg-background">
      <button
        type="button"
        className={cn(
          "flex min-h-16 w-full items-start gap-3 px-3 py-3 text-left",
          expandable && "hover:bg-muted/50 focus-visible:bg-muted/50"
        )}
        onClick={() => expandable && setExpanded((value) => !value)}
        aria-expanded={expandable ? expanded : undefined}
        disabled={!expandable}
      >
        <span
          className={cn(
            "flex size-9 shrink-0 items-center justify-center rounded-lg",
            config.className
          )}
        >
          <Icon className="size-4.5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-medium leading-snug">{notification.title}</span>
          <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">
            {notification.summary}
          </span>
          <span className="mt-1 block text-xs text-muted-foreground">
            {formatThaiTime(notification.occurredAt)} น.
            {notification.branch ? ` · ${notification.branch.name}` : ""}
          </span>
        </span>
        {expandable && (
          <ChevronDown
            className={cn(
              "mt-1 size-4 shrink-0 text-muted-foreground transition-transform",
              expanded && "rotate-180"
            )}
          />
        )}
      </button>
      {expanded && (
        <div className="border-t border-border bg-muted/30 px-3 py-3 pl-15">
          {notification.metadata.reason && (
            <p className="mb-2 text-xs text-muted-foreground">
              เหตุผล: {notification.metadata.reason}
            </p>
          )}
          {items.length > 0 && (
            <div className="space-y-1.5">
              {items.map((item, index) => (
                <div
                  key={`${item.ingredientId ?? item.ingredientName}-${index}`}
                  className="flex items-start justify-between gap-3 text-xs"
                >
                  <span className="min-w-0 flex-1 break-words">
                    {item.ingredientName || "วัตถุดิบ"}
                  </span>
                  <span className="shrink-0 font-medium">
                    {formatNumber(Number(item.quantity ?? 0))} {item.unit || ""}
                  </span>
                </div>
              ))}
              {Number(notification.metadata.itemCount ?? items.length) > items.length && (
                <p className="pt-1 text-xs text-muted-foreground">
                  และอีก{" "}
                  {Number(notification.metadata.itemCount ?? items.length) - items.length}{" "}
                  รายการ
                </p>
              )}
            </div>
          )}
          {changes.length > 0 && (
            <div className="space-y-2">
              {changes.map((change) => (
                <div key={change.field} className="text-xs">
                  <p className="font-medium">
                    {notificationChangeLabels[change.field] ?? change.field}
                  </p>
                  <p className="mt-0.5 break-words text-muted-foreground">
                    {notificationChangeValue(change, change.before)} →{" "}
                    {notificationChangeValue(change, change.after)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function LowStockNotificationList({ items }: { items: InventoryRow[] }) {
  if (items.length === 0) {
    return null
  }

  return (
    <section aria-labelledby="notification-action-heading">
      <div className="mb-2 flex items-center justify-between gap-3">
        <h3 id="notification-action-heading" className="text-sm font-semibold">
          ต้องจัดการ
        </h3>
        <Badge className="bg-amber-100 text-amber-900 hover:bg-amber-100">
          {items.length} รายการ
        </Badge>
      </div>
      <div className="overflow-hidden rounded-lg border border-amber-200">
        <div className="divide-y divide-amber-100">
          {items.map((item) => (
            <div key={item.ingredientId} className="bg-amber-50/60 p-3">
              <div className="flex items-start gap-3">
                <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-700" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{item.ingredient.name}</p>
                  <p className="mt-0.5 text-xs text-amber-900/80">
                    คงเหลือ {formatNumber(item.available)} {item.ingredient.unit} · จุดสั่งซื้อ{" "}
                    {formatNumber(item.reorderPoint)} {item.ingredient.unit}
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

function NotificationFeedPanel({
  store,
  filter,
}: {
  store: Store
  filter: NotificationFilter
}) {
  const notifications = store.notifications.filter((notification) => {
    if (filter === "inventory") {
      return isInventoryNotification(notification)
    }

    if (filter === "system") {
      return !isInventoryNotification(notification)
    }

    return true
  })
  const groups = Array.from(
    notifications.reduce((map, notification) => {
      const key = notificationDayKey(notification.occurredAt)
      map.set(key, [...(map.get(key) ?? []), notification])
      return map
    }, new Map<string, SystemNotification[]>())
  )
  const showLowStock = filter !== "system"

  return (
    <div className="space-y-5 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
      {showLowStock && <LowStockNotificationList items={store.lowStockItems} />}

      {store.isNotificationsLoading && (
        <div className="space-y-2" aria-label="กำลังโหลดการแจ้งเตือน">
          {[0, 1, 2].map((item) => (
            <div key={item} className="flex animate-pulse gap-3 rounded-lg border p-3">
              <div className="size-9 rounded-lg bg-muted" />
              <div className="flex-1 space-y-2 py-1">
                <div className="h-3 w-2/3 rounded bg-muted" />
                <div className="h-3 w-full rounded bg-muted" />
                <div className="h-3 w-1/3 rounded bg-muted" />
              </div>
            </div>
          ))}
        </div>
      )}

      {store.notificationError && !store.isNotificationsLoading && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-red-900">
          <p className="font-medium">โหลดกิจกรรมไม่สำเร็จ</p>
          <p className="mt-1 text-sm text-red-800">{store.notificationError}</p>
          <Button
            variant="outline"
            className="mt-3 h-11 border-red-200 bg-background"
            onClick={() => void store.refreshNotifications()}
          >
            ลองอีกครั้ง
          </Button>
        </div>
      )}

      {!store.isNotificationsLoading && !store.notificationError && groups.length > 0 && (
        <div className="space-y-5">
          {groups.map(([day, items]) => (
            <section key={day} aria-labelledby={`notification-day-${day}`}>
              <h3
                id={`notification-day-${day}`}
                className="mb-2 text-sm font-semibold text-muted-foreground"
              >
                {notificationDayLabel(day)}
              </h3>
              <div className="overflow-hidden rounded-lg border border-border divide-y divide-border">
                {items.map((notification) => (
                  <NotificationEventRow
                    key={notification.id}
                    notification={notification}
                  />
                ))}
              </div>
            </section>
          ))}
          {store.notificationHasMore && (
            <p className="text-center text-xs text-muted-foreground">
              แสดง 50 กิจกรรมล่าสุดในช่วง 7 วัน
            </p>
          )}
        </div>
      )}

      {!store.isNotificationsLoading &&
        !store.notificationError &&
        groups.length === 0 &&
        (!showLowStock || store.lowStockItems.length === 0) && (
          <div className="flex min-h-40 flex-col items-center justify-center px-6 text-center">
            <CircleCheck className="size-8 text-emerald-600" />
            <p className="mt-3 font-medium">ยังไม่มีกิจกรรมในหมวดนี้</p>
            <p className="mt-1 text-sm text-muted-foreground">
              กิจกรรมใหม่จะแสดงที่นี่อัตโนมัติ
            </p>
          </div>
        )}
    </div>
  )
}

function NotificationSheet({ store }: { store: Store }) {
  const [filter, setFilter] = useState<NotificationFilter>("all")
  const badgeCount = store.lowStockItems.length + store.notificationRecentCount

  return (
    <Sheet>
      <SheetTrigger
        render={
          <Button
            variant="outline"
            size="icon-lg"
            className="relative h-11 w-11"
          />
        }
      >
        <Bell className="size-5 text-sky-700" />
        {badgeCount > 0 && (
          <span className="absolute -right-1 -top-1 flex min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-[0.68rem] font-semibold leading-5 text-white">
            {badgeCount > 99 ? "99+" : badgeCount}
          </span>
        )}
        <span className="sr-only">แจ้งเตือน</span>
      </SheetTrigger>

      <SheetContent
        side="right"
        className="inset-y-0 right-0 left-auto h-dvh w-3/4 max-w-sm gap-0 overflow-hidden border-l p-0 sm:w-[28rem] sm:max-w-[28rem] [&_[data-slot=sheet-close]]:top-[max(0.75rem,env(safe-area-inset-top))] [&_[data-slot=sheet-close]]:right-3 [&_[data-slot=sheet-close]]:size-11"
      >
        <Tabs
          value={filter}
          onValueChange={(value) => {
            if (value === "all" || value === "inventory" || value === "system") {
              setFilter(value)
            }
          }}
          className="min-h-0 flex-1 gap-0"
        >
          <div className="shrink-0 border-b border-border bg-background px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-3 pr-14">
            <SheetHeader className="p-0">
              <SheetTitle>แจ้งเตือน</SheetTitle>
              <SheetDescription>
                กิจกรรม 7 วันล่าสุดของ {store.activeBranch?.name ?? "สาขาที่เลือก"}
              </SheetDescription>
            </SheetHeader>
            <div className="mt-3 flex justify-end">
              <TabsList className="h-8 w-fit p-0.5" aria-label="ประเภทการแจ้งเตือน">
                <TabsTrigger value="all" className="h-7 px-2.5 text-xs">
                  ทั้งหมด
                </TabsTrigger>
                <TabsTrigger value="inventory" className="h-7 px-2.5 text-xs">
                  คลัง
                </TabsTrigger>
                <TabsTrigger value="system" className="h-7 px-2.5 text-xs">
                  ระบบ
                </TabsTrigger>
              </TabsList>
            </div>
          </div>

          <TabsContent value="all" className="min-h-0 overflow-y-auto">
            <NotificationFeedPanel store={store} filter="all" />
          </TabsContent>
          <TabsContent value="inventory" className="min-h-0 overflow-y-auto">
            <NotificationFeedPanel store={store} filter="inventory" />
          </TabsContent>
          <TabsContent value="system" className="min-h-0 overflow-y-auto">
            <NotificationFeedPanel store={store} filter="system" />
          </TabsContent>
        </Tabs>
      </SheetContent>
    </Sheet>
  )
}

function BranchSwitcher({ store }: { store: Store }) {
  const [budgetBranchId, setBudgetBranchId] = useState("")
  const [budgetInput, setBudgetInput] = useState("")
  const [isUnlimitedBudget, setIsUnlimitedBudget] = useState(true)
  const budgetBranch = store.branches.find((branch) => branch.id === budgetBranchId)

  function openBudgetDialog(branch: Store["branches"][number]) {
    setBudgetBranchId(branch.id)
    setIsUnlimitedBudget(branch.dailyPurchaseBudget === null)
    setBudgetInput(
      branch.dailyPurchaseBudget === null ? "" : String(branch.dailyPurchaseBudget)
    )
  }

  async function handleSaveBudget() {
    if (!budgetBranch) {
      return
    }

    const result = await store.updateBranchBudget(
      budgetBranch.id,
      isUnlimitedBudget ? null : toNumber(budgetInput)
    )

    if (!result.ok) {
      showAppToast({
        id: `branch-budget-${budgetBranch.id}`,
        type: "error",
        title: "บันทึกงบประมาณไม่สำเร็จ",
        description: result.error ?? "ไม่สามารถบันทึกงบประมาณสาขาได้",
      })
      return
    }

    showAppToast({
      id: `branch-budget-${budgetBranch.id}`,
      type: "success",
      title: "บันทึกงบประมาณแล้ว",
      description: budgetBranch.name,
    })
    setBudgetBranchId("")
  }

  return (
    <>
      <Popover>
        <PopoverTrigger
          render={
            <Button
              variant="outline"
              className="h-11 w-11 px-0 sm:w-auto sm:px-3"
            />
          }
        >
          <Building2 className="size-5 text-sky-700" />
          <span className="hidden max-w-32 truncate text-sm sm:inline">
            {store.activeBranch?.code}
          </span>
          <span className="sr-only">เลือกโรงเรียนหรือสาขา</span>
        </PopoverTrigger>
        <PopoverContent
          align="end"
          className="max-h-[min(32rem,var(--available-height,calc(100dvh-1rem)))] w-[min(24rem,calc(100vw-1rem))] overflow-hidden p-2"
        >
          <div className="shrink-0 border-b border-border px-2 pb-2">
            <p className="font-semibold">เลือกโรงเรียน/สาขา</p>
            <p className="text-xs text-muted-foreground">
              แสดงเฉพาะสาขาที่บัญชีนี้มีสิทธิ์
            </p>
          </div>
          <div
            className="min-h-0 flex-1 space-y-1 overflow-y-auto overscroll-contain p-1"
            role="region"
            aria-label="รายการโรงเรียนและสาขา"
            tabIndex={0}
          >
            {store.accessibleBranches.map((branch) => {
              const isActive = branch.id === store.activeBranchId

              return (
                <div
                  key={branch.id}
                  className={cn(
                    "flex min-h-14 items-center gap-2 rounded-lg px-2 py-2 transition hover:bg-muted",
                    isActive && "bg-sky-50 text-sky-950"
                  )}
                >
                  <button
                    type="button"
                    className="min-w-0 flex-1 text-left"
                    onClick={() => store.setActiveBranch(branch.id)}
                  >
                    <span className="block truncate font-semibold">
                      {branch.name}
                    </span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {branch.code} · {branch.location}
                    </span>
                    <span className="block truncate text-xs text-muted-foreground">
                      งบรายวัน:{" "}
                      {branch.dailyPurchaseBudget === null
                        ? "ไม่จำกัด"
                        : formatCurrency(branch.dailyPurchaseBudget)}
                    </span>
                  </button>
                  {isActive ? (
                    <Badge
                      variant="outline"
                      className="h-7 shrink-0 border-sky-200 bg-sky-50 text-sky-700"
                    >
                      ใช้งาน
                    </Badge>
                  ) : (
                    <span className="flex size-7 shrink-0 items-center justify-center rounded-lg border border-border text-xs text-muted-foreground">
                      {branch.code}
                    </span>
                  )}
                  {store.canManageBranchBudget && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      className="shrink-0"
                      onClick={() => openBudgetDialog(branch)}
                    >
                      <Pencil className="size-4" />
                      <span className="sr-only">ตั้งงบสาขา</span>
                    </Button>
                  )}
                </div>
              )
            })}
          </div>
        </PopoverContent>
      </Popover>

      <Dialog
        open={Boolean(budgetBranch)}
        onOpenChange={(open) => {
          if (!open) {
            setBudgetBranchId("")
          }
        }}
      >
        <DialogContent className="w-[calc(100vw-2rem)] max-w-md gap-3 rounded-lg">
          <DialogHeader>
            <DialogTitle>ตั้งงบประมาณสาขา</DialogTitle>
            <DialogDescription>
              กำหนดเพดานยอดใบสั่งซื้อวัตถุดิบรายวันของสาขา
            </DialogDescription>
          </DialogHeader>
          {budgetBranch && (
            <div className="space-y-4 px-4">
              <div className="rounded-lg border border-border bg-muted/40 p-3">
                <p className="font-semibold">{budgetBranch.name}</p>
                <p className="text-sm text-muted-foreground">
                  {budgetBranch.code} · {budgetBranch.location}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  className={cn(
                    "min-h-11 rounded-lg border px-3 py-2 text-sm font-medium transition",
                    !isUnlimitedBudget
                      ? "border-sky-300 bg-sky-50 text-sky-800"
                      : "border-border text-muted-foreground"
                  )}
                  onClick={() => setIsUnlimitedBudget(false)}
                >
                  จำกัดงบ
                </button>
                <button
                  type="button"
                  className={cn(
                    "min-h-11 rounded-lg border px-3 py-2 text-sm font-medium transition",
                    isUnlimitedBudget
                      ? "border-sky-300 bg-sky-50 text-sky-800"
                      : "border-border text-muted-foreground"
                  )}
                  onClick={() => setIsUnlimitedBudget(true)}
                >
                  ไม่จำกัดงบ
                </button>
              </div>

              <div>
                <Label className="mb-2 block">งบรายวัน</Label>
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  className="h-11"
                  value={budgetInput}
                  disabled={isUnlimitedBudget}
                  onChange={(event) => setBudgetInput(event.target.value)}
                  placeholder="เช่น 1000"
                />
              </div>

            </div>
          )}
          <DialogFooter className="grid grid-cols-1 gap-2 p-4 pt-2 min-[390px]:grid-cols-2">
            <Button
              type="button"
              variant="outline"
              className="h-11 w-full"
              onClick={() => setBudgetBranchId("")}
            >
              ยกเลิก
            </Button>
            <Button
              type="button"
              className="h-11 w-full"
              disabled={store.isBranchBudgetSaving}
              onClick={handleSaveBudget}
            >
              {store.isBranchBudgetSaving ? (
                <LoaderCircle className="size-4 animate-spin" />
              ) : (
                <Save className="size-4" />
              )}
              บันทึกงบ
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

function DashboardView({ store }: { store: Store }) {
  return (
    <div className="space-y-4 pb-20 sm:space-y-5 sm:pb-0">
      {store.isDashboardLoading && (
        <div className="flex min-h-14 items-center gap-3 rounded-lg border border-sky-200 bg-sky-50 px-4 text-sm text-sky-900">
          <LoaderCircle className="size-4 animate-spin" />
          กำลังโหลดแดชบอร์ดจากฐานข้อมูล
        </div>
      )}

      {store.dashboardError && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {store.dashboardError}
        </div>
      )}

      <section className="grid grid-cols-2 gap-3 xl:grid-cols-3">
        <MetricCard
          label="ยอดซื้อรวมล่าสุด"
          value={formatCurrency(store.currentPurchaseTotal)}
          helper="คำนวณอัตโนมัติจากใบซื้อ"
          icon={ShoppingCart}
          tone="border-amber-200 bg-amber-50 text-amber-800"
        />
        <MetricCard
          label="ยอดซื้อรวมในสาขา"
          value={formatCurrency(store.dashboardSummary.purchaseTotal)}
          helper="รวมจากใบซื้อที่บันทึกในฐานข้อมูล"
          icon={ReceiptText}
          tone="border-emerald-200 bg-emerald-50 text-emerald-800"
        />
        <MetricCard
          label="สต็อกต้องดูแล"
          value={`${store.dashboardSummary.stockNeedCount} รายการ`}
          helper="คงเหลือไม่พอต่อการจองใช้"
          icon={AlertTriangle}
          tone="border-red-200 bg-red-50 text-red-800"
        />
      </section>

      <PurchaseOrderSection store={store} />
    </div>
  )
}

function MetricCard({
  label,
  value,
  helper,
  icon: Icon,
  tone,
  className,
  valueClassName,
}: {
  label: string
  value: string
  helper: string
  icon: LucideIcon
  tone: string
  className?: string
  valueClassName?: string
}) {
  return (
    <Card size="sm" className={cn("rounded-lg", className)}>
      <CardHeader className="gap-2">
        <CardAction>
          <span
            className={cn(
              "flex size-9 items-center justify-center rounded-lg border sm:size-10",
              tone
            )}
          >
            <Icon className="size-4 sm:size-5" />
          </span>
        </CardAction>
        <CardDescription className="pr-10 text-sm leading-snug sm:text-base">
          {label}
        </CardDescription>
        <CardTitle
          className={cn("text-xl leading-tight sm:text-2xl", valueClassName)}
        >
          {value}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-xs leading-snug text-muted-foreground sm:text-sm">
          {helper}
        </p>
      </CardContent>
    </Card>
  )
}

function PurchaseOrderSection({ store }: { store: Store }) {
  const purchaseOrderItems = store.purchaseOrderRows
  const isDraftPurchaseOrder = store.purchaseOrderSource === "draft"
  const isCombinedPurchaseOrder = store.purchaseOrderSource === "combined"
  const branchName = store.activeBranch?.name ?? "สาขาที่เลือก"
  const purchaseOrderTotal = purchaseOrderItems.reduce(
    (total, item) =>
      total + item.suggestedPurchaseQuantity * item.ingredient.defaultPrice,
    0
  )

  function handleExportPurchaseOrder() {
    exportPurchaseOrderXlsx({
      branchName: store.activeBranch?.name ?? "",
      items: purchaseOrderItems,
    })
  }

  function handleExportPurchaseOrderImage() {
    exportPurchaseOrderPng({
      branchName: store.activeBranch?.name ?? "",
      items: purchaseOrderItems,
    })
  }

  return (
    <section className="rounded-lg border border-border bg-background">
      <div className="flex flex-col gap-4 border-b border-border p-4 sm:flex-row sm:items-start sm:justify-between sm:p-5">
        <div>
          <div className="mb-2 flex items-center gap-2">
            <ReceiptText className="size-5 text-amber-600" />
            <h2 className="text-lg font-semibold">ใบสั่งซื้อวัตถุดิบ</h2>
          </div>
          <p className="text-sm text-muted-foreground">
            {isCombinedPurchaseOrder
              ? `รวมฉบับร่างและแจ้งเตือนสต็อกของ ${branchName}`
              : isDraftPurchaseOrder
                ? `ฉบับร่างจากหน้าบันทึกของมาเพิ่มของ ${branchName}`
                : `สร้างจากรายการที่ควรซื้อเพิ่มของ ${branchName}`}
          </p>
          <div className="mt-3 flex flex-wrap gap-2 text-sm">
            <Badge variant="secondary" className="h-7 px-3">
              {purchaseOrderItems.length} รายการ
            </Badge>
            <Badge
              variant="outline"
              className={cn(
                "h-7 px-3",
                (isDraftPurchaseOrder || isCombinedPurchaseOrder) &&
                  "border-amber-200 bg-amber-50 text-amber-700"
              )}
            >
              {isCombinedPurchaseOrder
                ? `ฉบับร่าง + แจ้งเตือนสต็อก${store.purchaseOrderDraftSavedAt ? ` · ${formatThaiTime(store.purchaseOrderDraftSavedAt)}` : ""}`
                : isDraftPurchaseOrder
                  ? `ฉบับร่าง${store.purchaseOrderDraftSavedAt ? ` · ${formatThaiTime(store.purchaseOrderDraftSavedAt)}` : ""}`
                  : "Auto จากสต็อก"}
            </Badge>
            <Badge variant="outline" className="h-7 px-3">
              รวมประมาณการ {formatCurrency(purchaseOrderTotal)}
            </Badge>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-row">
          <Button
            variant="outline"
            className="h-9 min-w-0 px-2 text-sm sm:h-11 sm:w-auto sm:px-4 sm:text-base"
            onClick={handleExportPurchaseOrderImage}
            disabled={purchaseOrderItems.length === 0}
          >
            <Download className="size-4" />
            <span className="truncate">Export PNG</span>
          </Button>
          <Button
            variant="outline"
            className="h-9 min-w-0 px-2 text-sm sm:h-11 sm:w-auto sm:px-4 sm:text-base"
            onClick={handleExportPurchaseOrder}
            disabled={purchaseOrderItems.length === 0}
          >
            <Download className="size-4" />
            <span className="truncate">Export XLSX</span>
          </Button>
        </div>
      </div>

      {purchaseOrderItems.length > 0 ? (
        <div className="table-scroll">
          <FreezableTable>
            <TableHeader>
              <TableRow>
                <TableHead className="w-16 text-center">#</TableHead>
                <TableHead>วัตถุดิบ</TableHead>
                <TableHead>ซัพพลายเออร์</TableHead>
                <TableHead className="text-right">คงเหลือ</TableHead>
                <TableHead className="text-right">ควรซื้อ</TableHead>
                <TableHead className="text-right">ราคาต่อหน่วย</TableHead>
                <TableHead className="text-right">รวม</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {purchaseOrderItems.map((item, index) => (
                <TableRow key={item.ingredientId}>
                  <TableCell className="text-center">{index + 1}</TableCell>
                  <TableCell>
                    <div className="font-medium">{item.ingredient.name}</div>
                    <div className="text-xs text-muted-foreground">
                      {item.ingredient.category}
                    </div>
                  </TableCell>
                  <TableCell>{item.ingredient.supplier}</TableCell>
                  <TableCell className="text-right">
                    {formatNumber(item.onHand)} {item.ingredient.unit}
                  </TableCell>
                  <TableCell className="text-right font-semibold">
                    {formatNumber(item.suggestedPurchaseQuantity)}{" "}
                    {item.ingredient.unit}
                  </TableCell>
                  <TableCell className="text-right">
                    {formatCurrency(item.ingredient.defaultPrice)}
                  </TableCell>
                  <TableCell className="text-right font-semibold">
                    {formatCurrency(
                      item.suggestedPurchaseQuantity *
                        item.ingredient.defaultPrice
                    )}
                  </TableCell>
                </TableRow>
              ))}
              <TableRow className="bg-muted/40">
                <TableCell colSpan={6} className="text-right font-semibold">
                  รวมประมาณการ
                </TableCell>
                <TableCell className="text-right font-bold">
                  {formatCurrency(purchaseOrderTotal)}
                </TableCell>
              </TableRow>
            </TableBody>
          </FreezableTable>
        </div>
      ) : (
        <div className="p-4 sm:p-5">
          <div className="rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground">
            วัตถุดิบเพียงพอต่อการจองใช้ปัจจุบัน
          </div>
        </div>
      )}
    </section>
  )
}

function ResponsiveDatePicker({
  value,
  onChange,
  disableFuture = false,
}: {
  value: Date
  onChange: (date: Date) => void
  disableFuture?: boolean
}) {
  const [isMobileOpen, setIsMobileOpen] = useState(false)
  const [draftDate, setDraftDate] = useState(value)
  const latestDate = disableFuture
    ? new Date(`${notificationDayKey(new Date())}T12:00:00`)
    : undefined

  function setMobileOpen(open: boolean) {
    if (open) {
      setDraftDate(value)
    }

    setIsMobileOpen(open)
  }

  return (
    <>
      <div className="sm:hidden">
        <Button
          type="button"
          variant="outline"
          className="h-11 w-full justify-start px-3 text-left"
          onClick={() => setMobileOpen(true)}
          aria-haspopup="dialog"
        >
          <CalendarIcon className="size-4 text-muted-foreground" />
          {formatThaiDate(value)}
        </Button>
        <Dialog open={isMobileOpen} onOpenChange={setMobileOpen}>
          <DialogContent
            showCloseButton={false}
            className="w-screen max-w-sm gap-0 overflow-hidden rounded-none border-x-0 p-0 min-[360px]:w-[calc(100vw-2rem)] min-[360px]:rounded-lg min-[360px]:border sm:hidden"
          >
            <DialogHeader className="gap-1 bg-primary p-5 pr-5 text-primary-foreground">
              <DialogTitle className="text-sm font-medium text-primary-foreground/85">
                วันที่เลือก
              </DialogTitle>
              <div className="text-2xl font-semibold text-primary-foreground">
                {formatThaiLongDate(draftDate)}
              </div>
              <DialogDescription className="sr-only">
                เลือกวันที่จากปฏิทิน แล้วกดตกลงเพื่อยืนยัน
              </DialogDescription>
            </DialogHeader>
            <div className="flex justify-center p-1">
              <Calendar
                mode="single"
                selected={draftDate}
                onSelect={(date) => {
                  if (date) {
                    setDraftDate(date)
                  }
                }}
                disabled={latestDate ? { after: latestDate } : undefined}
                locale={th}
                className="w-full p-2 [--cell-size:min(2.75rem,13.5vw)]"
                classNames={{
                  root: "w-full",
                  month: "w-full",
                  month_grid: "w-full",
                }}
              />
            </div>
            <DialogFooter className="grid grid-cols-2 gap-2 border-t border-border p-3">
              <Button
                type="button"
                variant="ghost"
                className="h-11"
                onClick={() => setMobileOpen(false)}
              >
                ยกเลิก
              </Button>
              <Button
                type="button"
                className="h-11"
                onClick={() => {
                  onChange(draftDate)
                  setMobileOpen(false)
                }}
              >
                ตกลง
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <div className="hidden sm:block">
        <Popover>
          <PopoverTrigger
            render={
              <Button
                variant="outline"
                className="h-11 w-full justify-start px-3 text-left"
              />
            }
          >
            <CalendarIcon className="size-4 text-muted-foreground" />
            {formatThaiDate(value)}
          </PopoverTrigger>
          <PopoverContent align="end" className="w-auto p-0">
            <Calendar
              mode="single"
              selected={value}
              onSelect={(date) => {
                if (date) {
                  onChange(date)
                }
              }}
              disabled={latestDate ? { after: latestDate } : undefined}
              locale={th}
            />
          </PopoverContent>
        </Popover>
      </div>
    </>
  )
}

function ResponsiveDateRangePicker({
  value,
  onChange,
  disableFuture = false,
}: {
  value: { from: Date; to: Date }
  onChange: (range: { from: Date; to: Date }) => void
  disableFuture?: boolean
}) {
  const [isMobileOpen, setIsMobileOpen] = useState(false)
  const [isDesktopOpen, setIsDesktopOpen] = useState(false)
  const [draftRange, setDraftRange] = useState<DateRange>(value)
  const latestDate = disableFuture
    ? new Date(`${notificationDayKey(new Date())}T12:00:00`)
    : undefined

  function resetDraftRange() {
    setDraftRange(value)
  }

  function setMobileOpen(open: boolean) {
    if (open) {
      resetDraftRange()
    }

    setIsMobileOpen(open)
  }

  function setDesktopOpen(open: boolean) {
    if (open) {
      resetDraftRange()
    }

    setIsDesktopOpen(open)
  }

  function applyRange(close: () => void) {
    if (!draftRange.from || !draftRange.to) {
      return
    }

    onChange({ from: draftRange.from, to: draftRange.to })
    close()
  }

  const reportRangeAnchor = latestDate ?? new Date()
  const recentRange = (dayCount: number) => {
    const to = new Date(reportRangeAnchor)
    const from = new Date(to)

    from.setDate(from.getDate() - (dayCount - 1))
    return { from, to }
  }
  const currentWeekRange = () => {
    const to = new Date(reportRangeAnchor)
    const from = new Date(to)
    const daysSinceMonday = (from.getDay() + 6) % 7

    from.setDate(from.getDate() - daysSinceMonday)
    return { from, to }
  }

  const selectedDraftLabel =
    draftRange.from && draftRange.to
      ? formatThaiDateRange({ from: draftRange.from, to: draftRange.to })
      : draftRange.from
        ? `${formatThaiLongDate(draftRange.from)} – เลือกวันสิ้นสุด`
        : "เลือกวันเริ่มต้นและวันสิ้นสุด"
  const quickRanges = [
    { id: "today", label: "วันนี้", range: recentRange(1) },
    { id: "this-week", label: "สัปดาห์นี้", range: currentWeekRange() },
    { id: "last-7-days", label: "7 วันล่าสุด", range: recentRange(7) },
    { id: "last-30-days", label: "30 วันล่าสุด", range: recentRange(30) },
  ]
  const rangeCalendar = (numberOfMonths: 1 | 2) => (
    <Calendar
      mode="range"
      required={false}
      resetOnSelect
      selected={draftRange}
      onSelect={(range) => setDraftRange(range ?? { from: undefined })}
      disabled={latestDate ? { after: latestDate } : undefined}
      locale={th}
      numberOfMonths={numberOfMonths}
      defaultMonth={draftRange.from}
      className={cn(
        numberOfMonths === 1 &&
          "w-full p-2 [--cell-size:min(2.75rem,13.5vw)]"
      )}
      classNames={
        numberOfMonths === 1
          ? {
              root: "w-full",
              month: "w-full",
              month_grid: "w-full",
            }
          : undefined
      }
    />
  )
  const quickRangeButtons = (
    <div className="flex flex-wrap gap-2 border-b border-border p-3">
      {quickRanges.map((range) => (
        <Button
          key={range.id}
          type="button"
          variant={
            draftRange.from &&
            draftRange.to &&
            notificationDayKey(draftRange.from) ===
              notificationDayKey(range.range.from) &&
            notificationDayKey(draftRange.to) ===
              notificationDayKey(range.range.to)
              ? "secondary"
              : "outline"
          }
          size="sm"
          aria-pressed={
            Boolean(draftRange.from) &&
            Boolean(draftRange.to) &&
            notificationDayKey(draftRange.from as Date) ===
              notificationDayKey(range.range.from) &&
            notificationDayKey(draftRange.to as Date) ===
              notificationDayKey(range.range.to)
          }
          onClick={() => setDraftRange(range.range)}
        >
          {range.label}
        </Button>
      ))}
    </div>
  )

  return (
    <>
      <div className="sm:hidden">
        <Button
          type="button"
          variant="outline"
          className="h-11 w-full justify-start px-3 text-left"
          onClick={() => setMobileOpen(true)}
          aria-haspopup="dialog"
          aria-label={`ช่วงวันที่รายงาน ${formatThaiDateRange(value)}`}
        >
          <CalendarIcon className="size-4 shrink-0 text-muted-foreground" />
          <span className="truncate">{formatThaiDateRange(value)}</span>
        </Button>
        <Dialog open={isMobileOpen} onOpenChange={setMobileOpen}>
          <DialogContent
            showCloseButton={false}
            className="max-h-[100dvh] w-screen max-w-sm gap-0 overflow-y-auto rounded-none border-x-0 p-0 min-[360px]:max-h-[calc(100dvh-2rem)] min-[360px]:w-[calc(100vw-2rem)] min-[360px]:rounded-lg min-[360px]:border sm:hidden"
          >
            <DialogHeader className="gap-1 bg-primary p-5 pr-5 text-primary-foreground">
              <DialogTitle className="text-sm font-medium text-primary-foreground/85">
                ช่วงวันที่รายงาน
              </DialogTitle>
              <div className="text-lg font-semibold leading-relaxed text-primary-foreground">
                {selectedDraftLabel}
              </div>
              <DialogDescription className="sr-only">
                เลือกวันเริ่มต้นและวันสิ้นสุด แล้วกดแสดงรายงาน
              </DialogDescription>
            </DialogHeader>
            {quickRangeButtons}
            <div className="flex justify-center">{rangeCalendar(1)}</div>
            <DialogFooter className="grid grid-cols-2 gap-2 border-t border-border p-3">
              <Button
                type="button"
                variant="ghost"
                className="h-11"
                onClick={() => setMobileOpen(false)}
              >
                ยกเลิก
              </Button>
              <Button
                type="button"
                className="h-11"
                disabled={!draftRange.from || !draftRange.to}
                onClick={() => applyRange(() => setMobileOpen(false))}
              >
                แสดงรายงาน
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <div className="hidden sm:block">
        <Popover open={isDesktopOpen} onOpenChange={setDesktopOpen}>
          <PopoverTrigger
            render={
              <Button
                variant="outline"
                className="h-11 w-full justify-start px-3 text-left"
                aria-label={`ช่วงวันที่รายงาน ${formatThaiDateRange(value)}`}
              />
            }
          >
            <CalendarIcon className="size-4 shrink-0 text-muted-foreground" />
            <span className="truncate">{formatThaiDateRange(value)}</span>
          </PopoverTrigger>
          <PopoverContent align="end" className="w-auto gap-0 p-0">
            {quickRangeButtons}
            {rangeCalendar(2)}
            <div className="flex items-center justify-between gap-3 border-t border-border p-3">
              <p className="max-w-sm text-xs text-muted-foreground">
                {selectedDraftLabel}
              </p>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setDesktopOpen(false)}
                >
                  ยกเลิก
                </Button>
                <Button
                  type="button"
                  size="sm"
                  disabled={!draftRange.from || !draftRange.to}
                  onClick={() => applyRange(() => setDesktopOpen(false))}
                >
                  แสดงรายงาน
                </Button>
              </div>
            </div>
          </PopoverContent>
        </Popover>
      </div>
    </>
  )
}

function PurchaseView({ store }: { store: Store }) {
  const [purchaseFormError, setPurchaseFormError] = useState("")
  const [purchaseText, setPurchaseText] = useState("")
  const [isPurchaseTextOpen, setIsPurchaseTextOpen] = useState(false)
  const [purchaseTextMode, setPurchaseTextMode] = useState<
    "inventory" | "ai"
  >("inventory")
  const [textImportFeedback, setTextImportFeedback] = useState<{
    kind: "success" | "warning" | "error"
    message: string
    details: string[]
    billName?: string
  } | null>(null)
  const [isPreparingScan, setIsPreparingScan] = useState(false)
  const [scanFeedback, setScanFeedback] = useState<{
    kind: "success" | "warning" | "error"
    message: string
    details: string[]
    billName?: string
  } | null>(null)
  const purchaseScanInputRef = useRef<HTMLInputElement | null>(null)
  const [isPurchaseConfirmOpen, setIsPurchaseConfirmOpen] = useState(false)
  const [expandedPurchaseBillIds, setExpandedPurchaseBillIds] = useState<
    Set<string>
  >(() => new Set())
  const [purchaseHistoryView, setPurchaseHistoryView] = useState<
    "table" | "mobile"
  >("mobile")
  const [purchaseGroupToDelete, setPurchaseGroupToDelete] =
    useState<SavedPurchaseBillGroup | null>(null)
  const [draftPurchaseToDelete, setDraftPurchaseToDelete] = useState<
    Store["draftPurchasesForDate"][number] | null
  >(null)
  const [isExportingPurchaseImage, setIsExportingPurchaseImage] =
    useState(false)
  const [purchaseExportSelection, setPurchaseExportSelection] =
    useState<HistoryExportSelection>(() => ({
      dateKey: "",
      excludedGroupIds: new Set(),
    }))
  const savedPurchaseRows = store.savedPurchasesForDate.flatMap((purchase) =>
    purchase.items.map((item) => ({ purchase, item }))
  )
  const savedPurchaseGroups = groupSavedPurchaseRowsByBill(
    savedPurchaseRows,
    store.ingredientById
  )
  const purchaseExportDateKey = notificationDayKey(store.purchaseDate)
  const excludedPurchaseExportGroupIds =
    purchaseExportSelection.dateKey === purchaseExportDateKey
      ? purchaseExportSelection.excludedGroupIds
      : new Set<string>()
  const selectedPurchaseExportGroups = savedPurchaseGroups.filter(
    (group) => !excludedPurchaseExportGroupIds.has(group.purchaseId)
  )
  const allPurchaseExportGroupsSelected =
    savedPurchaseGroups.length > 0 &&
    selectedPurchaseExportGroups.length === savedPurchaseGroups.length
  const somePurchaseExportGroupsSelected =
    selectedPurchaseExportGroups.length > 0 &&
    !allPurchaseExportGroupsSelected
  const visibleDraftPurchases = store.draftPurchasesForDate.filter(
    (purchase) => purchase.id !== store.editingPurchaseDraftId
  )
  const draftPurchaseRows = visibleDraftPurchases.flatMap((purchase) =>
    purchase.items.map((item) => ({ purchase, item }))
  )
  const purchaseBillGroups = Array.from(
    store.purchaseItems.reduce((groups, item) => {
      const billName = item.billName ?? ""
      groups.set(billName, [...(groups.get(billName) ?? []), item])
      return groups
    }, new Map<string, PurchaseItem[]>()),
    ([billName, items]) => ({ billName, items })
  )
  const editingDraftPurchase = store.editingPurchaseDraftId
    ? store.draftPurchasesForDate.find(
        (purchase) => purchase.id === store.editingPurchaseDraftId
      )
    : undefined
  const editingPurchaseBill = store.editingPurchaseDraftId
    ? purchaseBillGroups[0]
    : undefined
  const newPurchaseBillCount = purchaseBillGroups.length
  const totalPurchaseBillCount =
    visibleDraftPurchases.length + newPurchaseBillCount
  const budgetStatus = store.purchaseBudgetStatus
  const hasPurchasesToSubmit =
    store.purchaseItems.some((item) => item.ingredientId && item.quantity > 0) ||
    visibleDraftPurchases.length > 0
  const hasIncompletePurchaseItems = store.purchaseItems.some(
    (item) => !isPurchaseItemComplete(item)
  )
  const hasUnnamedPurchaseBill = purchaseBillGroups.some(
    (bill) => !bill.billName.trim()
  )
  const canSavePurchaseDraft = store.purchaseItems.length > 0
  const canSubmitPurchase =
    hasPurchasesToSubmit && !hasIncompletePurchaseItems
  async function handleConfirmSubmitPurchase() {
    setPurchaseFormError("")

    if (!hasPurchasesToSubmit) {
      setPurchaseFormError("กรุณาเพิ่มรายการวัตถุดิบอย่างน้อย 1 รายการ")
      return
    }

    const result = await store.submitPurchase()

    if (!result.ok) {
      showAppToast({
        id: "purchase-submit",
        type: "error",
        title: "บันทึกใบซื้อไม่สำเร็จ",
        description: result.error ?? "ไม่สามารถบันทึกใบซื้อได้",
      })
      return
    }

    setIsPurchaseConfirmOpen(false)
    showAppToast({
      id: "purchase-submit",
      type: "success",
      title: "บันทึกใบซื้อแล้ว",
      description: "อัปเดตคลังวัตถุดิบเรียบร้อยแล้ว",
    })
  }

  async function handleSavePurchaseDraft() {
    setPurchaseFormError("")
    const wasEditing = Boolean(store.editingPurchaseDraftId)
    const localResult = store.saveFormDraft()

    if (!localResult.ok) {
      showAppToast({
        id: "purchase-draft-save",
        type: "error",
        title: "บันทึกฉบับร่างไม่สำเร็จ",
        description:
          localResult.error ?? "ไม่สามารถบันทึกฉบับร่างในอุปกรณ์ได้",
      })
      return
    }

    if (hasIncompletePurchaseItems) {
      showAppToast({
        id: "purchase-draft-save",
        type: "info",
        title: "บันทึกร่างไว้ในอุปกรณ์แล้ว",
        description: "เมื่อกลับมาหน้านี้ระบบจะกู้รายการให้อัตโนมัติ",
      })
      return
    }

    const result = await store.savePurchaseDraft()

    showAppToast({
      id: "purchase-draft-save",
      type: result.ok ? "success" : "warning",
      title: result.ok
        ? wasEditing
          ? "บันทึกการแก้ไขฉบับร่างแล้ว"
          : "บันทึกฉบับร่างเข้าระบบแล้ว"
        : "บันทึกร่างไว้ในอุปกรณ์แล้ว",
      description: result.ok
        ? "สามารถกลับมาเปิดต่อได้ภายหลัง"
        : `แต่ส่งเข้าระบบไม่สำเร็จ: ${result.error ?? "กรุณาลองใหม่"}`,
    })
  }

  function handleEditPurchaseDraft(purchaseId: string) {
    setPurchaseFormError("")
    const result = store.beginPurchaseDraftEdit(purchaseId)

    showAppToast({
      id: "purchase-draft-edit",
      type: result.ok ? "info" : "error",
      title: result.ok ? "เปิดฉบับร่างเพื่อแก้ไขแล้ว" : "เปิดฉบับร่างไม่สำเร็จ",
      description: result.ok
        ? "กดบันทึกร่างเพื่อเก็บการเปลี่ยนแปลง"
        : (result.error ?? "ไม่สามารถเปิดฉบับร่างเพื่อแก้ไขได้"),
    })
  }

  function handleCancelPurchaseDraftEdit() {
    store.cancelPurchaseDraftEdit()
    showAppToast({
      id: "purchase-draft-edit",
      type: "info",
      title: "ยกเลิกการแก้ไขแล้ว",
      description: "ฉบับร่างเดิมยังไม่เปลี่ยนแปลง",
    })
  }

  async function handleDeletePurchaseDraft() {
    if (!draftPurchaseToDelete || store.isPurchaseDraftDeleting) {
      return
    }

    const result = await store.deletePurchaseDraft(draftPurchaseToDelete.id)

    if (!result.ok) {
      showAppToast({
        id: "purchase-draft-delete",
        type: "error",
        title: "ลบฉบับร่างไม่สำเร็จ",
        description: result.error ?? "ไม่สามารถลบฉบับร่างได้",
      })
      return
    }

    setDraftPurchaseToDelete(null)
    showAppToast({
      id: "purchase-draft-delete",
      type: "success",
      title: "ลบฉบับร่างแล้ว",
    })
  }

  async function handlePurchaseScanFile(file: File) {
    setScanFeedback(null)
    store.clearPurchaseScanError()
    setIsPreparingScan(true)

    try {
      const image = await preparePurchaseScanImage(file)
      const result = await store.scanPurchaseImage(image)

      if (!result.ok) {
        setScanFeedback({
          kind: "error",
          message: result.error,
          details: [],
        })
        return
      }

      const details = [
        result.needsReviewCount > 0
          ? `ต้องตรวจและจับคู่ ${result.needsReviewCount} รายการก่อนบันทึก`
          : "จับคู่วัตถุดิบและข้อมูลสำคัญครบแล้ว",
        ...(result.dateWarning ? [result.dateWarning] : []),
        ...result.warnings,
      ]
      setScanFeedback({
        kind:
          result.needsReviewCount > 0 || result.dateWarning
            ? "warning"
            : "success",
        message: `เติม “${result.billName}” จากรูปแล้ว ${result.itemCount} รายการ`,
        details,
        billName: result.billName,
      })

      window.setTimeout(() => {
        const bills = document.querySelectorAll<HTMLElement>(
          "[data-purchase-bill]"
        )
        bills.item(bills.length - 1)?.scrollIntoView({
          behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
            ? "auto"
            : "smooth",
          block: "center",
        })
      }, 0)
    } catch (error) {
      setScanFeedback({
        kind: "error",
        message:
          error instanceof Error
            ? error.message
            : "ไม่สามารถเตรียมรูปสำหรับสแกนได้",
        details: [],
      })
    } finally {
      setIsPreparingScan(false)
    }
  }

  async function handlePurchaseTextImport() {
    setTextImportFeedback(null)
    store.clearPurchaseTextImportError()
    const result = await store.importPurchaseText(
      purchaseText,
      purchaseTextMode
    )

    if (!result.ok) {
      setTextImportFeedback({
        kind: "error",
        message: result.error,
        details: [],
      })
      return
    }

    setPurchaseText("")
    setIsPurchaseTextOpen(false)
    setTextImportFeedback({
      kind: result.needsReviewCount > 0 ? "warning" : "success",
      message: `สร้าง “${result.billName}” แล้ว ${result.itemCount} รายการ`,
      details: [
        result.needsReviewCount > 0
          ? `ต้องตรวจสอบ ${result.needsReviewCount} รายการก่อนบันทึก`
          : "จับคู่วัตถุดิบ จำนวน หน่วย และราคาครบแล้ว",
        ...result.warnings,
      ],
      billName: result.billName,
    })

    window.setTimeout(() => {
      const bills = document.querySelectorAll<HTMLElement>(
        "[data-purchase-bill]"
      )
      bills.item(bills.length - 1)?.scrollIntoView({
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "auto"
          : "smooth",
        block: "center",
      })
    }, 0)
  }

  async function handleDeletePurchaseDraftItem(
    purchaseId: string,
    itemId: string
  ) {
    const result = await store.deletePurchaseDraftItem(purchaseId, itemId)

    showAppToast({
      id: `purchase-draft-item-delete-${purchaseId}`,
      type: result.ok ? "success" : "error",
      title: result.ok ? "ลบรายการฉบับร่างแล้ว" : "ลบรายการไม่สำเร็จ",
      description: result.ok
        ? undefined
        : (result.error ?? "ไม่สามารถลบรายการฉบับร่างได้"),
    })
  }

  function setPurchaseExportGroupSelected(
    purchaseId: string,
    selected: boolean
  ) {
    setPurchaseExportSelection((current) => {
      const excludedGroupIds =
        current.dateKey === purchaseExportDateKey
          ? new Set(current.excludedGroupIds)
          : new Set<string>()

      if (selected) {
        excludedGroupIds.delete(purchaseId)
      } else {
        excludedGroupIds.add(purchaseId)
      }

      return { dateKey: purchaseExportDateKey, excludedGroupIds }
    })
  }

  function setAllPurchaseExportGroupsSelected(selected: boolean) {
    setPurchaseExportSelection({
      dateKey: purchaseExportDateKey,
      excludedGroupIds: selected
        ? new Set()
        : new Set(savedPurchaseGroups.map((group) => group.purchaseId)),
    })
  }

  async function handleExportPurchaseImage() {
    if (
      selectedPurchaseExportGroups.length === 0 ||
      isExportingPurchaseImage
    ) {
      return
    }

    setIsExportingPurchaseImage(true)

    try {
      await saveDailySummaryImages({
        type: "purchase",
        branchName: store.activeBranch?.name ?? "-",
        date: store.purchaseDate,
        groups: selectedPurchaseExportGroups.map((group) => ({
          title: group.billName,
          total: group.total,
          rows: group.rows.map(({ item }) => ({
            name:
              item.ingredient?.name ??
              store.ingredientById.get(item.ingredientId)?.name ??
              "วัตถุดิบ",
            quantity: item.quantity,
            unit: item.unit,
            unitPrice: item.unitPrice,
            price: item.lineTotal,
          })),
        })),
      })

      showAppToast({
        id: "purchase-export",
        type: "info",
        title: `เริ่มดาวน์โหลด ${selectedPurchaseExportGroups.length} บิลแล้ว`,
        description: "ตรวจสอบโฟลเดอร์ Downloads ในแอปไฟล์",
      })
    } catch (error) {
      showAppToast({
        id: "purchase-export",
        type: "error",
        title: "สร้างรูปสรุปไม่สำเร็จ",
        description:
          error instanceof Error
            ? error.message
            : "ไม่สามารถสร้างรูปสรุปของมาเพิ่มได้",
      })
    } finally {
      setIsExportingPurchaseImage(false)
    }
  }

  async function handleDeleteSavedPurchase() {
    if (!purchaseGroupToDelete || store.isDailyRecordDeleting) {
      return
    }

    const result = await store.deleteSavedPurchase(
      purchaseGroupToDelete.purchaseId
    )

    if (!result.ok) {
      showAppToast({
        id: "purchase-delete",
        type: "error",
        title: "ลบบิลซื้อเข้าไม่สำเร็จ",
        description: result.error ?? "ไม่สามารถลบบิลซื้อเข้าได้",
      })
      return
    }

    setPurchaseGroupToDelete(null)
    showAppToast({
      id: "purchase-delete",
      type: "success",
      title: "ลบบิลซื้อเข้าแล้ว",
      description: "ปรับยอดคลังเรียบร้อยแล้ว",
    })
  }

  function togglePurchaseBill(purchaseId: string) {
    setExpandedPurchaseBillIds((current) => {
      const next = new Set(current)

      if (next.has(purchaseId)) {
        next.delete(purchaseId)
      } else {
        next.add(purchaseId)
      }

      return next
    })
  }

  return (
    <div className="space-y-5">
      {budgetStatus.isOverBudget && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          ร่างใบซื้อนี้ทำให้ยอดรวมรายวันเกินงบประมาณสาขา กรุณาลดรายการหรือปรับงบก่อนบันทึก
        </div>
      )}

      {!store.canEditPurchase && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          บัญชีนี้มีสิทธิ์ดูบันทึกของมาเพิ่ม แต่ไม่มีสิทธิ์เพิ่ม ลบ หรือแก้ไขรายการ
        </div>
      )}

      {(store.purchaseError || purchaseFormError) && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {store.purchaseError || purchaseFormError}
        </div>
      )}

      {(scanFeedback || store.purchaseScanError) && (
        <div
          aria-live="polite"
          className={cn(
            "flex flex-col gap-3 rounded-lg border px-4 py-3 text-sm sm:flex-row sm:items-start sm:justify-between",
            scanFeedback?.kind === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : scanFeedback?.kind === "warning"
                ? "border-amber-200 bg-amber-50 text-amber-950"
                : "border-red-200 bg-red-50 text-red-900"
          )}
        >
          <div className="flex min-w-0 gap-2.5">
            {scanFeedback?.kind === "success" ? (
              <CircleCheck className="mt-0.5 size-4 shrink-0" />
            ) : (
              <AlertTriangle className="mt-0.5 size-4 shrink-0" />
            )}
            <div className="min-w-0">
              <p className="font-medium">
                {scanFeedback?.message || store.purchaseScanError}
              </p>
              {scanFeedback && scanFeedback.details.length > 0 && (
                <ul className="mt-1 space-y-0.5 text-xs leading-relaxed sm:text-sm">
                  {scanFeedback.details.map((detail, index) => (
                    <li key={`${detail}-${index}`}>{detail}</li>
                  ))}
                </ul>
              )}
            </div>
          </div>
          {scanFeedback?.billName && (
            <Button
              variant="outline"
              size="sm"
              className="h-9 shrink-0 bg-background"
              onClick={() => {
                store.removePurchaseBill(scanFeedback.billName ?? "")
                setScanFeedback(null)
              }}
            >
              <Trash2 className="size-4" />
              ลบบิลนี้
            </Button>
          )}
        </div>
      )}

      {(textImportFeedback || store.purchaseTextImportError) && (
        <div
          aria-live="polite"
          className={cn(
            "flex flex-col gap-3 rounded-lg border px-4 py-3 text-sm sm:flex-row sm:items-start sm:justify-between",
            textImportFeedback?.kind === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : textImportFeedback?.kind === "warning"
                ? "border-amber-200 bg-amber-50 text-amber-950"
                : "border-red-200 bg-red-50 text-red-900"
          )}
        >
          <div className="flex min-w-0 gap-2.5">
            {textImportFeedback?.kind === "success" ? (
              <CircleCheck className="mt-0.5 size-4 shrink-0" />
            ) : (
              <AlertTriangle className="mt-0.5 size-4 shrink-0" />
            )}
            <div className="min-w-0">
              <p className="font-medium">
                {textImportFeedback?.message || store.purchaseTextImportError}
              </p>
              {textImportFeedback && textImportFeedback.details.length > 0 && (
                <ul className="mt-1 space-y-0.5 text-xs leading-relaxed sm:text-sm">
                  {textImportFeedback.details.map((detail, index) => (
                    <li key={`${detail}-${index}`}>{detail}</li>
                  ))}
                </ul>
              )}
            </div>
          </div>
          {textImportFeedback?.billName && (
            <Button
              variant="outline"
              size="sm"
              className="h-9 shrink-0 bg-background"
              onClick={() => {
                store.removePurchaseBill(textImportFeedback.billName ?? "")
                setTextImportFeedback(null)
              }}
            >
              <Trash2 className="size-4" />
              ลบบิลนี้
            </Button>
          )}
        </div>
      )}

      <section className="rounded-lg border border-border bg-background p-3 sm:p-5">
        <div className="mb-4 grid gap-3 lg:grid-cols-[1fr_auto] lg:items-end">
          <div>
            <div className="mb-1.5 flex items-center gap-2 sm:mb-2">
              <Plus className="size-4 text-amber-600 sm:size-5" />
              <h2 className="text-base font-semibold sm:text-lg">
                บันทึกของมาเพิ่ม
              </h2>
            </div>
            <p className="text-xs leading-snug text-muted-foreground sm:text-sm">
              สร้างได้หลายบิลในรอบเดียว แต่ละบิลมีชื่อและรายการของตัวเอง แล้วบันทึกเข้าคลังพร้อมกัน
            </p>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
            <div className="min-w-52">
              <Label className="mb-2 block">วันที่</Label>
              <ResponsiveDatePicker
                value={store.purchaseDate}
                onChange={store.setPurchaseDate}
              />
            </div>
            <div className="min-w-72">
              <Label className="mb-2 block">เพิ่มบิลด้วย</Label>
              <input
                ref={purchaseScanInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                tabIndex={-1}
                aria-label="เลือกรูปบิลจากมือถือ"
                onChange={(event) => {
                  const file = event.currentTarget.files?.[0]
                  event.currentTarget.value = ""

                  if (file) {
                    void handlePurchaseScanFile(file)
                  }
                }}
              />
              <div className="grid grid-cols-2 gap-2">
                <Button
                  type="button"
                  variant={isPurchaseTextOpen ? "secondary" : "outline"}
                  className={cn("h-11", !isPurchaseTextOpen && "bg-background")}
                  aria-expanded={isPurchaseTextOpen}
                  aria-controls="purchase-text-import-panel"
                  onClick={() => setIsPurchaseTextOpen((current) => !current)}
                  disabled={
                    !store.canEditPurchase ||
                    Boolean(store.editingPurchaseDraftId) ||
                    store.isPurchaseTextImporting
                  }
                >
                  <List className="size-4" />
                  รายการรวม
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="h-11 bg-background"
                  onClick={() => {
                    setIsPurchaseTextOpen(false)
                    purchaseScanInputRef.current?.click()
                  }}
                  disabled={
                    !store.canEditPurchase ||
                    Boolean(store.editingPurchaseDraftId) ||
                    isPreparingScan ||
                    store.isPurchaseScanning
                  }
                >
                  {isPreparingScan || store.isPurchaseScanning ? (
                    <>
                      <LoaderCircle className="size-4 animate-spin" />
                      กำลังอ่าน
                    </>
                  ) : (
                    <>
                      <ImageUp className="size-4" />
                      อัปโหลดรูปบิล
                    </>
                  )}
                </Button>
              </div>
            </div>
          </div>
        </div>

        {isPurchaseTextOpen && (
        <div
          id="purchase-text-import-panel"
          className="mb-4 border-t border-border pt-4"
        >
          <div className="mb-3 flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between sm:gap-4">
            <div>
              <Label htmlFor="purchase-text-import" className="text-sm font-semibold">
                รายการรวม
              </Label>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground sm:text-sm">
                หนึ่งรายการต่อบรรทัด เช่น “หมู 2 กก. 180” โดยเลขท้ายคือราคาต่อหน่วย
              </p>
            </div>
            <span className="text-xs text-muted-foreground">
              {purchaseText.length.toLocaleString("th-TH")}/20,000 ตัวอักษร
            </span>
          </div>
          <Textarea
            id="purchase-text-import"
            value={purchaseText}
            maxLength={20_000}
            rows={5}
            placeholder={"หมู 2 กก. 180\nน้ำมันพืช 3 ขวด 55\nผงมะนาวคนอร์"}
            className="min-h-32"
            disabled={
              !store.canEditPurchase ||
              Boolean(store.editingPurchaseDraftId) ||
              store.isPurchaseTextImporting
            }
            onChange={(event) => setPurchaseText(event.target.value)}
            onKeyDown={(event) => {
              if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
                event.preventDefault()
                if (purchaseText.trim() && !store.isPurchaseTextImporting) {
                  void handlePurchaseTextImport()
                }
              }
            }}
          />
          <div className="mt-3 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
            <Tabs
              value={purchaseTextMode}
              onValueChange={(value) =>
                setPurchaseTextMode(value as "inventory" | "ai")
              }
              className="gap-1"
            >
              <TabsList className="h-10 w-full sm:w-fit" aria-label="วิธีแยกรายการรวม">
                <TabsTrigger value="inventory" className="h-9 px-3">
                  <Database className="size-4" />
                  ค้นจากคลัง
                </TabsTrigger>
                <TabsTrigger value="ai" className="h-9 px-3">
                  <MessageCircle className="size-4" />
                  แยกด้วย AI
                </TabsTrigger>
              </TabsList>
              <p className="text-xs leading-relaxed text-muted-foreground">
                {purchaseTextMode === "inventory"
                  ? "ไม่ใช้ AI: ค้นชื่อที่ตรงหรือใกล้เคียงจากคลังของสาขานี้"
                  : "AI จะช่วยอ่านรูปแบบข้อความที่ไม่สม่ำเสมอ แล้วจับคู่กับคลังอีกครั้ง"}
              </p>
            </Tabs>
            <Button
              type="button"
              className="h-11 w-full lg:w-auto"
              onClick={() => void handlePurchaseTextImport()}
              disabled={
                !store.canEditPurchase ||
                Boolean(store.editingPurchaseDraftId) ||
                !purchaseText.trim() ||
                store.isPurchaseTextImporting
              }
            >
              {store.isPurchaseTextImporting ? (
                <>
                  <LoaderCircle className="size-4 animate-spin" />
                  กำลังแยกรายการ
                </>
              ) : (
                <>
                  <List className="size-4" />
                  สร้างบิลจากรายการ
                </>
              )}
            </Button>
          </div>
        </div>
        )}

        <div className="grid min-w-0 gap-4 xl:grid-cols-[minmax(0,1fr)_22rem]">
          <div className="min-w-0 space-y-4">
            {store.draftPurchasesForDate.map((purchase) =>
              purchase.id === store.editingPurchaseDraftId &&
              editingPurchaseBill ? (
                <PurchaseBillCard
                  key={purchase.id}
                  billName={editingPurchaseBill.billName}
                  items={editingPurchaseBill.items}
                  store={store}
                  savedDraft={{
                    receiptImagePath: purchase.receiptImagePath,
                    onCancel: handleCancelPurchaseDraftEdit,
                    onDelete: () => setDraftPurchaseToDelete(purchase),
                  }}
                />
              ) : (
                <DraftPurchaseBillCard
                  key={purchase.id}
                  purchase={purchase}
                  store={store}
                  onEdit={handleEditPurchaseDraft}
                  onDelete={() => setDraftPurchaseToDelete(purchase)}
                  onDeleteItem={handleDeletePurchaseDraftItem}
                />
              )
            )}
            {!editingDraftPurchase &&
              purchaseBillGroups.map((bill) => (
                <PurchaseBillCard
                  key={bill.items[0]?.id ?? bill.billName}
                  billName={bill.billName}
                  items={bill.items}
                  store={store}
                />
              ))}
            {visibleDraftPurchases.length === 0 &&
              purchaseBillGroups.length === 0 && (
                <div className="rounded-lg border border-dashed border-border p-5 text-center">
                  <p className="text-sm text-muted-foreground">
                    ยังไม่มีบิล กด “เพิ่มบิล” เพื่อเริ่มบันทึกของมาเพิ่ม
                  </p>
                  <Button
                    variant="outline"
                    className="mt-3 h-10"
                    onClick={store.addPurchaseBill}
                    disabled={
                      !store.canEditPurchase ||
                      Boolean(store.editingPurchaseDraftId)
                    }
                  >
                    <Plus className="size-4" />
                    เพิ่มบิลแรก
                  </Button>
                </div>
              )}
            {(visibleDraftPurchases.length > 0 ||
              purchaseBillGroups.length > 0) && (
              <Button
                variant="outline"
                className="h-10 w-full border-dashed bg-background"
                onClick={store.addPurchaseBill}
                disabled={
                  !store.canEditPurchase ||
                  Boolean(store.editingPurchaseDraftId) ||
                  hasUnnamedPurchaseBill
                }
                title={
                  store.editingPurchaseDraftId
                    ? "บันทึกหรือยกเลิกการแก้ไขฉบับร่างก่อนเพิ่มบิลใหม่"
                    : hasUnnamedPurchaseBill
                    ? "กรอกชื่อบิลปัจจุบันก่อนเพิ่มบิลถัดไป"
                    : "เพิ่มบิลถัดไป"
                }
              >
                <Plus className="size-4" />
                เพิ่มบิลถัดไป
              </Button>
            )}
          </div>

          <div
            className={cn(
              "rounded-lg border p-2.5 sm:p-4",
              budgetStatus.isOverBudget
                ? "border-red-200 bg-red-50 text-red-950"
                : "border-sky-200 bg-sky-50 text-sky-950"
            )}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-base font-semibold leading-tight">
                สรุปของมาเพิ่ม
              </span>
              <Badge variant="secondary" className="h-6 shrink-0 text-xs sm:h-7 sm:text-sm">
                {totalPurchaseBillCount} บิล · {store.purchaseItems.length + draftPurchaseRows.length} รายการ
              </Badge>
            </div>
            <div className="mt-2 border-t border-sky-200 pt-2 sm:mt-3 sm:pt-3">
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm font-medium">ยอดซื้อ</span>
                <span className="text-base font-bold leading-none sm:text-lg">
                  {formatCurrency(budgetStatus.projected)}
                </span>
              </div>
            </div>
            <div
              className={cn(
                "hidden sm:mt-3 sm:block sm:space-y-2 sm:text-sm",
                budgetStatus.isOverBudget ? "text-red-900" : "text-sky-900"
              )}
            >
              <div className="flex items-center justify-between gap-4">
                <span>งบของวัน</span>
                <span className="font-semibold">
                  {budgetStatus.isLimited
                    ? formatCurrency(budgetStatus.budget ?? 0)
                    : "ไม่จำกัด"}
                </span>
              </div>
              <div className="flex items-center justify-between gap-4">
                <span>บันทึกแล้ว</span>
                <span className="font-semibold">
                  {formatCurrency(budgetStatus.used)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-4">
                <span>ยังไม่บันทึก</span>
                <span className="font-semibold">
                  {formatCurrency(budgetStatus.draft)}
                </span>
              </div>
              {budgetStatus.isLimited && (
                <div className="flex items-center justify-between gap-4">
                  <span>คงเหลือหลังบันทึก</span>
                  <span className="font-semibold">
                    {formatCurrency(budgetStatus.remaining ?? 0)}
                  </span>
                </div>
              )}
            </div>
            <div className="mt-2 grid grid-cols-2 gap-2 sm:mt-3">
              <Button
                variant="outline"
                className="col-span-2 h-9 bg-background text-sm sm:h-10"
                onClick={handleSavePurchaseDraft}
                disabled={
                  !store.canEditPurchase ||
                  !canSavePurchaseDraft ||
                  store.isPurchaseSaving
                }
                title="บันทึกรายการที่กรอกไว้ในอุปกรณ์ก่อนออกจากหน้านี้"
              >
                <ReceiptText className="size-4" />
                บันทึกร่าง
              </Button>
              <Button
                className="col-span-2 h-9 text-sm sm:h-10"
                onClick={() => setIsPurchaseConfirmOpen(true)}
                disabled={
                  !store.canEditPurchase ||
                  store.isPurchaseSaving ||
                  budgetStatus.isOverBudget ||
                  !canSubmitPurchase
                }
                title="บันทึกใบซื้อและอัปเดตคลัง"
              >
                {store.isPurchaseSaving ? (
                  <>
                    <LoaderCircle className="size-4 animate-spin" />
                    กำลังบันทึก
                  </>
                ) : (
                  <>
                    <Save className="size-4" />
                    บันทึกซื้อ
                  </>
                )}
              </Button>
            </div>
            <p
              className={cn(
                "mt-3 hidden text-sm sm:block",
                budgetStatus.isOverBudget ? "text-red-700" : "text-sky-700"
              )}
            >
              {budgetStatus.isOverBudget
                ? "ระบบจะไม่บันทึกใบซื้อที่เกินงบประมาณรายวันของสาขา"
                : "ระบบจะบันทึกใบซื้อและเพิ่มคงเหลือในคลังวัตถุดิบทันที"}
            </p>
          </div>
        </div>
      </section>

      <section className="overflow-hidden rounded-lg border border-border bg-background">
        <Tabs
          value={purchaseHistoryView}
          onValueChange={(value) => {
            if (value === "table" || value === "mobile") {
              setPurchaseHistoryView(value)
            }
          }}
          className="gap-0"
        >
          <div className="flex flex-col gap-3 border-b border-border p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-semibold">ประวัติของมาเพิ่มวันนี้</h2>
              <p className="text-sm text-muted-foreground">
                รายการที่บันทึกแล้วของวันที่เลือก แยกตามชื่อบิลและซัพพลายเออร์
              </p>
            </div>
            <div className="flex w-full flex-wrap items-center justify-between gap-2 sm:w-auto sm:justify-end">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 bg-background"
                onClick={() => void handleExportPurchaseImage()}
                disabled={
                  selectedPurchaseExportGroups.length === 0 ||
                  isExportingPurchaseImage
                }
                title={
                  selectedPurchaseExportGroups.length > 0
                    ? "ดาวน์โหลดเฉพาะบิลที่เลือกเป็นไฟล์ PNG"
                    : "เลือกอย่างน้อย 1 บิลจากประวัติด้านล่าง"
                }
              >
                {isExportingPurchaseImage ? (
                  <LoaderCircle className="size-3.5 animate-spin" />
                ) : (
                  <Download className="size-3.5" />
                )}
                บันทึกเป็นรูป
              </Button>
              <Badge variant="secondary" className="h-7 shrink-0">
                {savedPurchaseRows.length} รายการ
              </Badge>
              <TabsList
                className="h-8 w-fit flex-none p-0.5"
                aria-label="รูปแบบการแสดงประวัติของมาเพิ่ม"
              >
                <TabsTrigger value="mobile" className="h-7 px-2 text-xs">
                  <List className="size-3.5" />
                  รายการ
                </TabsTrigger>
                <TabsTrigger value="table" className="h-7 px-2 text-xs">
                  <Table2 className="size-3.5" />
                  ตาราง
                </TabsTrigger>
              </TabsList>
            </div>
          </div>

          {savedPurchaseGroups.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/30 px-3 py-2 sm:px-4">
              <HistoryExportCheckbox
                checked={allPurchaseExportGroupsSelected}
                indeterminate={somePurchaseExportGroupsSelected}
                label="เลือกบิลทั้งหมด"
                showLabel
                onChange={setAllPurchaseExportGroupsSelected}
              />
              <span className="text-xs text-muted-foreground sm:text-sm">
                เลือกแล้ว {selectedPurchaseExportGroups.length} จาก {savedPurchaseGroups.length} บิลสำหรับบันทึกเป็นรูป
              </span>
            </div>
          )}

          <TabsContent value="table">
            <div className="table-scroll">
              <FreezableTable className="min-w-[44rem] text-sm">
                <TableHeader>
                  <TableRow>
                    <TableHead>วัตถุดิบ</TableHead>
                    <TableHead>ปริมาณ</TableHead>
                    <TableHead>หน่วย</TableHead>
                    <TableHead>ราคาซื้อ/หน่วย</TableHead>
                    <TableHead className="text-right">รวม</TableHead>
                    <TableHead className="w-28">สถานะ</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {savedPurchaseGroups.map((group) => (
                    <Fragment key={group.purchaseId}>
                      <PurchaseBillGroupHeader
                        billName={group.billName}
                        count={group.rows.length}
                        total={group.total}
                        receiptImagePath={group.receiptImagePath}
                        selected={!excludedPurchaseExportGroupIds.has(group.purchaseId)}
                        onSelectedChange={(selected) =>
                          setPurchaseExportGroupSelected(
                            group.purchaseId,
                            selected
                          )
                        }
                        canDelete={store.canDeletePurchaseRecords}
                        isDeleting={store.isDailyRecordDeleting}
                        onDelete={() => setPurchaseGroupToDelete(group)}
                      />
                      {group.supplierGroups.map((supplierGroup) => (
                        <Fragment
                          key={`${group.purchaseId}-${supplierGroup.supplier}`}
                        >
                          <PurchaseSupplierGroupHeader
                            supplier={supplierGroup.supplier}
                            count={supplierGroup.rows.length}
                            total={supplierGroup.total}
                          />
                          {supplierGroup.rows.map(({ purchase, item }) => (
                            <SavedPurchaseTableRow
                              key={`${purchase.id}-${item.id}`}
                              item={item}
                              store={store}
                            />
                          ))}
                        </Fragment>
                      ))}
                    </Fragment>
                  ))}
                  {savedPurchaseRows.length === 0 && (
                    <TableRow>
                      <TableCell
                        colSpan={6}
                        className="h-16 text-center text-sm text-muted-foreground"
                      >
                        {store.isPurchasesLoading
                          ? "กำลังโหลดประวัติของมาเพิ่ม"
                          : "ยังไม่มีรายการของมาเพิ่มในวันที่เลือก"}
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </FreezableTable>
            </div>
          </TabsContent>

          <TabsContent value="mobile">
            <div className="divide-y divide-border">
              {savedPurchaseGroups.map((group) => (
                <PurchaseHistoryMobileGroup
                  key={group.purchaseId}
                  group={group}
                  store={store}
                  expanded={expandedPurchaseBillIds.has(group.purchaseId)}
                  onToggle={() => togglePurchaseBill(group.purchaseId)}
                  selected={!excludedPurchaseExportGroupIds.has(group.purchaseId)}
                  onSelectedChange={(selected) =>
                    setPurchaseExportGroupSelected(group.purchaseId, selected)
                  }
                  onDelete={() => setPurchaseGroupToDelete(group)}
                />
              ))}
              {savedPurchaseRows.length === 0 && (
                <div className="px-4 py-8 text-center text-sm text-muted-foreground">
                  {store.isPurchasesLoading
                    ? "กำลังโหลดประวัติของมาเพิ่ม"
                    : "ยังไม่มีรายการของมาเพิ่มในวันที่เลือก"}
                </div>
              )}
            </div>
          </TabsContent>
        </Tabs>
      </section>

      <Dialog
        open={isPurchaseConfirmOpen}
        onOpenChange={setIsPurchaseConfirmOpen}
      >
        <DialogContent className="w-[calc(100vw-2rem)] max-w-md">
          <DialogHeader>
            <DialogTitle>ยืนยันบันทึกใบซื้อ</DialogTitle>
            <DialogDescription>
              ระบบจะบันทึกรายการเป็นใบซื้อและอัปเดตคลังวัตถุดิบ
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 px-4">
            <div className="rounded-lg border border-border bg-muted/40 p-3">
              <div className="flex items-center justify-between gap-4">
                <span className="text-muted-foreground">บิลที่จะบันทึก</span>
                <span className="font-semibold">
                  {totalPurchaseBillCount} บิล
                </span>
              </div>
              <div className="mt-2 flex items-center justify-between gap-4">
                <span className="text-muted-foreground">รายการทั้งหมด</span>
                <span className="font-semibold">
                  {store.purchaseItems.length + draftPurchaseRows.length} รายการ
                </span>
              </div>
              <div className="mt-3 border-t border-border pt-3">
                <div className="flex items-center justify-between gap-4">
                  <span className="font-medium">ยอดที่จะบันทึก</span>
                  <span className="text-lg font-bold">
                    {formatCurrency(budgetStatus.draft)}
                  </span>
                </div>
              </div>
            </div>
            {budgetStatus.isLimited && (
              <div
                className={cn(
                  "rounded-lg border p-3 text-sm",
                  budgetStatus.isOverBudget
                    ? "border-red-200 bg-red-50 text-red-800"
                    : "border-sky-200 bg-sky-50 text-sky-800"
                )}
              >
                คงเหลือหลังบันทึก {formatCurrency(budgetStatus.remaining ?? 0)}
              </div>
            )}
          </div>
          <DialogFooter className="grid grid-cols-1 gap-2 p-4 pt-2 min-[390px]:grid-cols-2">
            <Button
              type="button"
              variant="outline"
              className="h-11 w-full"
              onClick={() => setIsPurchaseConfirmOpen(false)}
            >
              ยกเลิก
            </Button>
            <Button
              type="button"
              className="h-11 w-full"
              disabled={
                store.isPurchaseSaving ||
                budgetStatus.isOverBudget ||
                !canSubmitPurchase
              }
              onClick={handleConfirmSubmitPurchase}
            >
              {store.isPurchaseSaving ? (
                <LoaderCircle className="size-4 animate-spin" />
              ) : (
                <Save className="size-4" />
              )}
              ยืนยันบันทึก
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <PermanentDeleteDialog
        open={Boolean(draftPurchaseToDelete)}
        title="ลบฉบับร่าง"
        itemName={draftPurchaseToDelete?.vendor ?? ""}
        description="ฉบับร่างยังไม่เพิ่มยอดเข้าคลัง"
        consequence="ระบบจะลบรายการและรูปบิลของฉบับร่างนี้ การดำเนินการนี้ไม่สามารถย้อนกลับได้"
        confirmLabel="ลบฉบับร่าง"
        isDeleting={store.isPurchaseDraftDeleting}
        onOpenChange={(open) => {
          if (!open) {
            setDraftPurchaseToDelete(null)
          }
        }}
        onConfirm={() => void handleDeletePurchaseDraft()}
      />

      <PermanentDeleteDialog
        open={Boolean(purchaseGroupToDelete)}
        title="ลบบิลซื้อเข้าถาวร"
        itemName={purchaseGroupToDelete?.billName ?? ""}
        consequence="ระบบจะลบบิล รูปใบเสร็จ และย้อนจำนวนกับต้นทุนออกจากคลัง หากวัตถุดิบถูกใช้หรือจองไปแล้ว ระบบจะไม่อนุญาตให้ลบ"
        isDeleting={store.isDailyRecordDeleting}
        onOpenChange={(open) => {
          if (!open) {
            setPurchaseGroupToDelete(null)
          }
        }}
        onConfirm={() => void handleDeleteSavedPurchase()}
      />

    </div>
  )
}

function groupSavedPurchaseRowsByBill(
  rows: SavedPurchaseRow[],
  ingredientById: Store["ingredientById"]
): SavedPurchaseBillGroup[] {
  const groupsByPurchase = new Map<
    string,
    Omit<SavedPurchaseBillGroup, "rows" | "supplierGroups"> & {
      rows: SavedPurchaseRow[]
    }
  >()

  for (const row of rows) {
    const existingGroup = groupsByPurchase.get(row.purchase.id)

    if (existingGroup) {
      existingGroup.rows.push(row)
      continue
    }

    groupsByPurchase.set(row.purchase.id, {
      purchaseId: row.purchase.id,
      billName: row.purchase.vendor,
      receiptImagePath: row.purchase.receiptImagePath,
      total: row.purchase.total,
      rows: [row],
    })
  }

  return Array.from(groupsByPurchase.values()).map((group) => {
    const groupsBySupplier = new Map<string, SavedPurchaseSupplierGroup>()

    for (const row of group.rows) {
      const ingredient =
        row.item.ingredient ?? ingredientById.get(row.item.ingredientId)
      const supplier =
        ingredient?.supplier.trim() || "ไม่ระบุซัพพลายเออร์"
      const existingSupplierGroup = groupsBySupplier.get(supplier)

      if (existingSupplierGroup) {
        existingSupplierGroup.rows.push(row)
        existingSupplierGroup.total += row.item.lineTotal
      } else {
        groupsBySupplier.set(supplier, {
          supplier,
          total: row.item.lineTotal,
          rows: [row],
        })
      }
    }

    return {
      ...group,
      supplierGroups: Array.from(groupsBySupplier.values()),
    }
  })
}

function PurchaseHistoryMobileGroup({
  group,
  store,
  expanded,
  onToggle,
  selected,
  onSelectedChange,
  onDelete,
}: {
  group: SavedPurchaseBillGroup
  store: Store
  expanded: boolean
  onToggle: () => void
  selected: boolean
  onSelectedChange: (selected: boolean) => void
  onDelete: () => void
}) {
  return (
    <section>
      <div
        className={cn(
          "flex items-center transition-colors",
          selected ? "bg-sky-50/70" : "bg-muted/30"
        )}
      >
        <div className="ml-2 shrink-0">
          <HistoryExportCheckbox
            checked={selected}
            label={`เลือกบิล ${group.billName} สำหรับบันทึกเป็นรูป`}
            onChange={onSelectedChange}
          />
        </div>
        <button
          type="button"
          className="flex min-h-14 min-w-0 flex-1 items-center justify-between gap-3 px-2 py-3 text-left transition-colors hover:bg-sky-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:px-4"
          onClick={onToggle}
          aria-expanded={expanded}
        >
          <span className="flex min-w-0 items-center gap-2">
            <ReceiptText className="size-4 shrink-0 text-sky-700" />
            <span className="min-w-0">
              <span className="block truncate font-semibold text-sky-950">
                {group.billName}
              </span>
              <span className="mt-0.5 block text-xs text-sky-800">
                {group.rows.length} รายการ
              </span>
            </span>
          </span>
          <span className="flex shrink-0 items-center gap-2">
            <span className="text-right text-sm font-semibold text-sky-950">
              {formatCurrency(group.total)}
            </span>
            <ChevronDown
              className={cn(
                "size-4 text-sky-800 transition-transform",
                expanded && "rotate-180"
              )}
            />
          </span>
        </button>
        {(group.receiptImagePath || store.canDeletePurchaseRecords) && (
          <div className="mr-3 flex shrink-0 items-center gap-1">
            {group.receiptImagePath && (
              <PurchaseReceiptImageLink
                receiptImagePath={group.receiptImagePath}
                className="shrink-0"
              />
            )}
            {store.canDeletePurchaseRecords && (
              <Button
                type="button"
                variant="ghost"
                size="icon-lg"
                className="size-9 text-red-600 hover:bg-red-100 hover:text-red-700"
                onClick={onDelete}
                disabled={store.isDailyRecordDeleting}
                title={`ลบบิล ${group.billName}`}
              >
                <Trash2 className="size-4" />
                <span className="sr-only">ลบบิล {group.billName}</span>
              </Button>
            )}
          </div>
        )}
      </div>

      {expanded && (
        <div className="border-t border-border">
          {group.supplierGroups.map((supplierGroup) => (
            <section key={`${group.purchaseId}-${supplierGroup.supplier}`}>
              <div className="flex min-h-11 items-center justify-between gap-3 bg-muted/60 px-4 py-2.5">
                <div className="flex min-w-0 items-center gap-2">
                  <Building2 className="size-4 shrink-0 text-muted-foreground" />
                  <span className="truncate text-sm font-medium">
                    {supplierGroup.supplier}
                  </span>
                  <Badge variant="outline" className="h-6 shrink-0 bg-background text-xs">
                    {supplierGroup.rows.length}
                  </Badge>
                </div>
                <span className="shrink-0 text-xs font-semibold text-muted-foreground">
                  {formatCurrency(supplierGroup.total)}
                </span>
              </div>

              <div className="divide-y divide-border">
                {supplierGroup.rows.map(({ purchase, item }) => {
                  const ingredient =
                    item.ingredient ?? store.ingredientById.get(item.ingredientId)

                  return (
                    <article key={`${purchase.id}-${item.id}`} className="px-4 py-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 font-medium">
                          {ingredient?.name ?? "วัตถุดิบ"}
                        </div>
                        <Badge variant="secondary" className="h-6 shrink-0 text-xs">
                          บันทึกแล้ว
                        </Badge>
                      </div>
                      <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 text-sm">
                        <div>
                          <dt className="text-xs text-muted-foreground">จำนวน</dt>
                          <dd className="mt-0.5 font-medium">
                            {formatNumber(item.quantity)} {item.unit}
                          </dd>
                        </div>
                        <div className="text-right">
                          <dt className="text-xs text-muted-foreground">
                            ราคาซื้อ/หน่วย
                          </dt>
                          <dd className="mt-0.5 font-medium">
                            {formatCurrency(item.unitPrice)}
                          </dd>
                        </div>
                        <div className="col-span-2 flex items-center justify-between border-t border-border pt-2">
                          <dt className="text-xs text-muted-foreground">รวม</dt>
                          <dd className="font-semibold">
                            {formatCurrency(item.lineTotal)}
                          </dd>
                        </div>
                      </dl>
                    </article>
                  )
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </section>
  )
}

function PurchaseBillGroupHeader({
  billName,
  count,
  total,
  receiptImagePath,
  selected,
  onSelectedChange,
  canDelete,
  isDeleting,
  onDelete,
}: {
  billName: string
  count: number
  total: number
  receiptImagePath: string | null
  selected: boolean
  onSelectedChange: (selected: boolean) => void
  canDelete: boolean
  isDeleting: boolean
  onDelete: () => void
}) {
  return (
    <TableRow
      className={cn(
        selected
          ? "bg-sky-50/80 hover:bg-sky-50/80"
          : "bg-muted/30 hover:bg-muted/40"
      )}
    >
      <TableCell colSpan={6} className="px-3 py-2 sm:px-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2">
            <HistoryExportCheckbox
              checked={selected}
              label={`เลือกบิล ${billName} สำหรับบันทึกเป็นรูป`}
              onChange={onSelectedChange}
            />
            <ReceiptText className="size-4 shrink-0 text-sky-700" />
            <span className="truncate font-semibold text-sky-950">
              {billName}
            </span>
            <Badge variant="secondary" className="h-6 shrink-0">
              {count} รายการ
            </Badge>
          </div>
          <div className="flex shrink-0 items-center gap-3">
            {receiptImagePath && (
              <PurchaseReceiptImageLink receiptImagePath={receiptImagePath} />
            )}
            <div className="text-right text-xs font-semibold text-sky-950 sm:text-sm">
              <span className="hidden sm:inline">รวม </span>
              {formatCurrency(total)}
            </div>
            {canDelete && (
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                className="text-red-600 hover:bg-red-100 hover:text-red-700"
                onClick={onDelete}
                disabled={isDeleting}
                title={`ลบบิล ${billName}`}
              >
                <Trash2 className="size-4" />
                <span className="sr-only">ลบบิล {billName}</span>
              </Button>
            )}
          </div>
        </div>
      </TableCell>
    </TableRow>
  )
}

function PurchaseSupplierGroupHeader({
  supplier,
  count,
  total,
}: {
  supplier: string
  count: number
  total: number
}) {
  return (
    <TableRow className="bg-muted/60 hover:bg-muted/60">
      <TableCell colSpan={6} className="px-3 py-2 sm:px-4">
        <div className="flex items-center justify-between gap-3 pl-3 sm:pl-6">
          <div className="flex min-w-0 items-center gap-2">
            <Building2 className="size-4 shrink-0 text-muted-foreground" />
            <span className="truncate text-sm font-medium">{supplier}</span>
            <Badge variant="outline" className="h-6 shrink-0 bg-background text-xs">
              {count} รายการ
            </Badge>
          </div>
          <span className="shrink-0 text-sm font-semibold">
            รวม {formatCurrency(total)}
          </span>
        </div>
      </TableCell>
    </TableRow>
  )
}

function DraftPurchaseBillCard({
  purchase,
  store,
  onEdit,
  onDelete,
  onDeleteItem,
}: {
  purchase: Store["draftPurchasesForDate"][number]
  store: Store
  onEdit: (purchaseId: string) => void
  onDelete: () => void
  onDeleteItem: (purchaseId: string, itemId: string) => void
}) {
  return (
    <section className="min-w-0 overflow-hidden rounded-lg border border-amber-200 bg-background">
      <div className="flex flex-col gap-3 border-b border-amber-200 bg-amber-50/70 p-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <ReceiptText className="size-4 shrink-0 text-amber-700" />
          <div className="min-w-0 flex-1">
            <h3 className="truncate font-semibold">{purchase.vendor}</h3>
            <p className="mt-0.5 text-xs text-muted-foreground sm:hidden">
              {purchase.items.length} รายการ · {formatCurrency(purchase.total)}
            </p>
          </div>
          <Badge variant="secondary" className="hidden h-6 shrink-0 text-xs sm:inline-flex">
            {purchase.items.length} รายการ
          </Badge>
          <Badge variant="outline" className="h-6 shrink-0 border-amber-200 bg-amber-50 text-xs text-amber-800">
            ฉบับร่าง
          </Badge>
        </div>
        <div
          className={cn(
            "grid gap-2 sm:flex sm:justify-end",
            purchase.receiptImagePath
              ? "grid-cols-[auto_1fr_auto]"
              : "grid-cols-[1fr_auto]"
          )}
        >
          {purchase.receiptImagePath && (
            <PurchaseReceiptImageLink
              receiptImagePath={purchase.receiptImagePath}
              className="h-11 border-amber-200 sm:h-10"
            />
          )}
          <Button
            type="button"
            variant="outline"
            className="h-11 bg-background sm:h-10"
            onClick={() => onEdit(purchase.id)}
            disabled={!store.canEditPurchase || store.isPurchaseSaving}
          >
            <Pencil className="size-3.5" />
            แก้ไข
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon-lg"
            className="h-11 w-11 shrink-0 border-red-200 bg-background text-red-600 hover:bg-red-50 hover:text-red-700 sm:h-10 sm:w-10"
            onClick={onDelete}
            disabled={!store.canEditPurchase || store.isPurchaseDraftDeleting}
            title={`ลบฉบับร่าง ${purchase.vendor}`}
          >
            <Trash2 className="size-4" />
            <span className="sr-only">ลบฉบับร่าง {purchase.vendor}</span>
          </Button>
        </div>
      </div>
      <div className="divide-y divide-border sm:hidden">
        {purchase.items.map((item, index) => (
          <DraftPurchaseMobileItem
            key={item.id}
            purchase={purchase}
            item={item}
            index={index}
            store={store}
            onDelete={onDeleteItem}
          />
        ))}
      </div>
      <div className="hidden table-scroll sm:block">
        <PurchaseItemsTableHeader>
          {purchase.items.map((item, index) => (
            <DraftPurchaseTableRow
              key={item.id}
              purchase={purchase}
              item={item}
              index={index}
              store={store}
              onDelete={onDeleteItem}
            />
          ))}
        </PurchaseItemsTableHeader>
      </div>
    </section>
  )
}

function PurchaseReceiptImageLink({
  receiptImagePath,
  className,
}: {
  receiptImagePath: string
  className?: string
}) {
  return (
    <a
      href={receiptImagePath}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        buttonVariants({ variant: "outline", size: "sm" }),
        "h-8 bg-background px-2.5 text-xs",
        className
      )}
      aria-label="ดูรูปบิลในแท็บใหม่"
    >
      <ExternalLink className="size-3.5" />
      ดูรูป
    </a>
  )
}

type BufferedStoreInputProps = Omit<
  ComponentProps<typeof Input>,
  "defaultValue" | "onBlur" | "onChange" | "value"
> & {
  value: string | number
  onCommit: (value: string) => void
}

function BufferedStoreInput({
  value,
  onCommit,
  onKeyDown,
  ...props
}: BufferedStoreInputProps) {
  const externalValue = String(value)
  const [draftValue, setDraftValue] = useState(externalValue)
  const inputRef = useRef<HTMLInputElement | null>(null)
  const commitRef = useRef(onCommit)
  const externalValueRef = useRef(externalValue)
  const commitTimerRef = useRef<number | null>(null)

  useEffect(() => {
    commitRef.current = onCommit
  }, [onCommit])

  useEffect(() => {
    externalValueRef.current = externalValue

    if (document.activeElement !== inputRef.current) {
      setDraftValue(externalValue)
    }
  }, [externalValue])

  useEffect(
    () => () => {
      if (commitTimerRef.current !== null) {
        window.clearTimeout(commitTimerRef.current)
      }
    },
    []
  )

  function commit(nextValue: string) {
    if (commitTimerRef.current !== null) {
      window.clearTimeout(commitTimerRef.current)
      commitTimerRef.current = null
    }

    if (nextValue !== externalValueRef.current) {
      commitRef.current(nextValue)
    }
  }

  function scheduleCommit(nextValue: string) {
    if (commitTimerRef.current !== null) {
      window.clearTimeout(commitTimerRef.current)
    }

    commitTimerRef.current = window.setTimeout(() => commit(nextValue), 300)
  }

  return (
    <Input
      {...props}
      ref={inputRef}
      value={draftValue}
      onChange={(event) => {
        const nextValue = event.target.value
        setDraftValue(nextValue)
        scheduleCommit(nextValue)
      }}
      onBlur={() => commit(draftValue)}
      onKeyDown={(event) => {
        onKeyDown?.(event)

        if (event.defaultPrevented) {
          return
        }

        if (event.key === "Enter") {
          commit(event.currentTarget.value)
          event.currentTarget.blur()
        } else if (event.key === "Escape") {
          if (commitTimerRef.current !== null) {
            window.clearTimeout(commitTimerRef.current)
            commitTimerRef.current = null
          }
          setDraftValue(externalValueRef.current)
          event.currentTarget.blur()
        }
      }}
    />
  )
}

function PurchaseBillCard({
  billName,
  items,
  store,
  savedDraft,
}: {
  billName: string
  items: PurchaseItem[]
  store: Store
  savedDraft?: {
    receiptImagePath?: string | null
    onCancel: () => void
    onDelete: () => void
  }
}) {
  const total = items.reduce((sum, item) => sum + lineTotal(item), 0)
  const isDesktopLayout = useDesktopLayout()

  return (
    <section
      data-purchase-bill
      className={cn(
        "min-w-0 overflow-hidden rounded-lg border bg-background",
        savedDraft ? "border-amber-200" : "border-border"
      )}
    >
      <div
        className={cn(
          "flex flex-col gap-3 border-b p-3 sm:flex-row sm:items-center sm:justify-between",
          savedDraft
            ? "border-amber-200 bg-amber-50/70"
            : "border-border bg-muted/30"
        )}
      >
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <ReceiptText
            className={cn(
              "size-4 shrink-0",
              savedDraft ? "text-amber-700" : "text-primary"
            )}
          />
          <BufferedStoreInput
            value={billName}
            onCommit={(nextName) =>
              store.renamePurchaseBill(billName, nextName)
            }
            className="h-10 min-w-0 flex-1 bg-background font-semibold sm:max-w-64"
            placeholder="ชื่อบิล"
            aria-label="ชื่อบิล"
            disabled={!store.canEditPurchase}
          />
          <Badge variant="secondary" className="hidden h-6 shrink-0 text-xs sm:inline-flex">
            {items.length} รายการ
          </Badge>
          {savedDraft && (
            <Badge
              variant="outline"
              className="h-6 shrink-0 border-amber-200 bg-amber-50 text-xs text-amber-800"
            >
              ฉบับร่าง
            </Badge>
          )}
        </div>
        <div className="grid grid-cols-[1fr_auto] gap-2 sm:flex sm:justify-end">
          <Button
            variant="outline"
            className="h-11 bg-background sm:h-10"
            onClick={() => store.addPurchaseItemToBill(billName)}
            disabled={!store.canEditPurchase}
          >
            <Plus className="size-4" />
            เพิ่มรายการ
          </Button>
          <Button
            variant="outline"
            size="icon-lg"
            className="h-11 w-11 border-red-200 bg-background text-red-600 hover:bg-red-50 hover:text-red-700 sm:h-10 sm:w-10"
            onClick={() =>
              savedDraft
                ? savedDraft.onDelete()
                : store.removePurchaseBill(billName)
            }
            disabled={
              !store.canEditPurchase ||
              Boolean(savedDraft && store.isPurchaseDraftDeleting)
            }
            title="ลบบิลนี้"
          >
            {savedDraft && store.isPurchaseDraftDeleting ? (
              <LoaderCircle className="size-4 animate-spin" />
            ) : (
              <Trash2 className="size-4" />
            )}
            <span className="sr-only">ลบบิลนี้</span>
          </Button>
        </div>
      </div>
      {savedDraft && (
        <div className="flex flex-col gap-2 border-b border-amber-200 bg-amber-50/20 px-3 py-2.5 text-amber-900 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-2 text-xs sm:text-sm">
            <Pencil className="size-3.5 shrink-0" />
            <span>
              กำลังแก้ไข · กด “บันทึกร่าง” เพื่อเก็บการเปลี่ยนแปลง
            </span>
          </div>
          <div className="flex items-center justify-end gap-2">
            {savedDraft.receiptImagePath && (
              <PurchaseReceiptImageLink
                receiptImagePath={savedDraft.receiptImagePath}
                className="border-amber-200"
              />
            )}
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-8 text-amber-900 hover:bg-amber-100 hover:text-amber-950"
              onClick={savedDraft.onCancel}
              disabled={store.isPurchaseSaving}
            >
              ยกเลิก
            </Button>
          </div>
        </div>
      )}
      {isDesktopLayout ? (
        <div className="table-scroll">
          <PurchaseItemsTableHeader>
            {items.map((item, index) => (
              <PurchaseTableRow
                key={item.id}
                index={index}
                item={item}
                store={store}
                isDraftSaved={Boolean(savedDraft)}
              />
            ))}
            <TableRow className={savedDraft ? "bg-amber-50/40" : "bg-muted/20"}>
              <TableCell colSpan={5} className="text-right font-medium">
                รวมบิล
              </TableCell>
              <TableCell className="text-right font-bold">
                {formatCurrency(total)}
              </TableCell>
              <TableCell />
            </TableRow>
          </PurchaseItemsTableHeader>
        </div>
      ) : (
        <div
          className={cn(
            "divide-y",
            savedDraft ? "divide-amber-200" : "divide-border"
          )}
        >
          {items.map((item, index) => (
            <PurchaseMobileItem
              key={item.id}
              index={index}
              item={item}
              store={store}
              isDraftSaved={Boolean(savedDraft)}
            />
          ))}
          <div
            className={cn(
              "flex items-center justify-between px-3 py-2.5 text-sm",
              savedDraft ? "bg-amber-50/40" : "bg-muted/20"
            )}
          >
            <span className="font-medium">รวมบิล</span>
            <span className="font-bold">{formatCurrency(total)}</span>
          </div>
        </div>
      )}
    </section>
  )
}

function PurchaseMobileItem({
  index,
  item,
  store,
  isDraftSaved = false,
}: {
  index: number
  item: PurchaseItem
  store: Store
  isDraftSaved?: boolean
}) {
  return (
    <div
      className={cn(
        "space-y-3 p-3",
        isDraftSaved ? "bg-amber-50/30" : "bg-background"
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <Badge variant="secondary" className="h-6">
          รายการ {index + 1}
        </Badge>
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold">
            {lineTotal(item) > 0 ? formatCurrency(lineTotal(item)) : ""}
          </span>
          <Button
            variant="ghost"
            size="icon-lg"
            className="h-10 w-10 text-red-600 hover:bg-red-50 hover:text-red-700"
            onClick={() => store.removePurchaseItem(item.id)}
            disabled={!store.canEditPurchase}
            title={`ลบรายการ ${index + 1}`}
          >
            <X className="size-4" />
            <span className="sr-only">ลบรายการ {index + 1}</span>
          </Button>
        </div>
      </div>

      <IngredientSelect
        key={`${item.id}-${item.ingredientId}`}
        item={item}
        store={store}
        className="w-full min-w-0"
        hideMobileLabel={false}
      />

      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label className="mb-1.5 block text-xs">ปริมาณ</Label>
          <BufferedStoreInput
            type="number"
            min="0"
            step="0.01"
            value={item.quantity === 0 ? "" : item.quantity}
            onCommit={(nextValue) =>
              store.updatePurchaseItem(item.id, {
                quantity: toNumber(nextValue),
              })
            }
            className="h-11"
            disabled={!store.canEditPurchase}
          />
        </div>
        <div>
          <Label className="mb-1.5 block text-xs">หน่วย</Label>
          <BufferedStoreInput
            className="h-11"
            value={item.unit}
            onCommit={(nextValue) =>
              store.updatePurchaseItem(item.id, { unit: nextValue })
            }
            disabled={!store.canEditPurchase}
          />
        </div>
        <div className="col-span-2">
          <Label className="mb-1.5 block text-xs">ราคาต่อหน่วย</Label>
          <BufferedStoreInput
            type="number"
            min="0"
            step="0.01"
            value={item.unitPrice === 0 ? "" : item.unitPrice}
            onCommit={(nextValue) =>
              store.updatePurchaseItem(item.id, {
                unitPrice: toNumber(nextValue),
              })
            }
            className="h-11"
            disabled={!store.canEditPurchase}
          />
        </div>
      </div>
    </div>
  )
}

function DraftPurchaseMobileItem({
  purchase,
  item,
  index,
  store,
  onDelete,
}: {
  purchase: Store["draftPurchasesForDate"][number]
  item: Store["draftPurchasesForDate"][number]["items"][number]
  index: number
  store: Store
  onDelete: (purchaseId: string, itemId: string) => void
}) {
  const ingredient = item.ingredient ?? store.ingredientById.get(item.ingredientId)

  return (
    <div className="space-y-2.5 p-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="text-xs text-muted-foreground">รายการ {index + 1}</div>
          <div className="truncate font-medium">
            {ingredient?.name ?? "วัตถุดิบ"}
          </div>
          <div className="text-xs text-muted-foreground">
            {ingredient?.supplier || "ไม่ระบุซัพพลายเออร์"}
          </div>
        </div>
          <Button
            variant="ghost"
            size="icon-lg"
            className="h-10 w-10 shrink-0 text-red-600 hover:bg-red-50 hover:text-red-700"
            onClick={() => onDelete(purchase.id, item.id)}
            disabled={!store.canEditPurchase || store.isPurchaseDraftDeleting}
            title={`ลบรายการ ${index + 1}`}
        >
          {store.isPurchaseDraftDeleting ? (
            <LoaderCircle className="size-4 animate-spin" />
          ) : (
            <X className="size-4" />
          )}
          <span className="sr-only">ลบรายการฉบับร่าง {index + 1}</span>
        </Button>
      </div>
      <div className="grid grid-cols-2 gap-2 rounded-lg bg-amber-50 px-3 py-2 text-sm">
        <div>
          <div className="text-xs text-muted-foreground">ปริมาณ</div>
          <div className="font-medium">
            {formatNumber(item.quantity)} {item.unit}
          </div>
        </div>
        <div className="text-right">
          <div className="text-xs text-muted-foreground">รวม</div>
          <div className="font-semibold">{formatCurrency(item.lineTotal)}</div>
        </div>
      </div>
    </div>
  )
}

function PurchaseItemsTableHeader({ children }: { children: ReactNode }) {
  return (
    <FreezableTable className="w-full min-w-[45rem] table-fixed text-xs sm:text-sm">
      <colgroup>
        <col className="w-10" />
        <col className="w-56" />
        <col className="w-20" />
        <col className="w-20" />
        <col className="w-[5.5rem]" />
        <col className="w-24" />
        <col className="w-28" />
      </colgroup>
      <TableHeader>
        <TableRow>
          <TableHead className="text-center">#</TableHead>
          <TableHead>ชื่อวัตถุดิบ</TableHead>
          <TableHead>ปริมาณ</TableHead>
          <TableHead>หน่วย</TableHead>
          <TableHead>ราคาต่อหน่วย</TableHead>
          <TableHead className="text-right">ราคารวม</TableHead>
          <TableHead />
        </TableRow>
      </TableHeader>
      <TableBody>{children}</TableBody>
    </FreezableTable>
  )
}

function SavedPurchaseTableRow({
  item,
  store,
}: {
  item: Store["savedPurchasesForDate"][number]["items"][number]
  store: Store
}) {
  const ingredient = item.ingredient ?? store.ingredientById.get(item.ingredientId)

  return (
    <TableRow className="bg-muted/30">
      <TableCell>
        <div className="font-medium">{ingredient?.name ?? "วัตถุดิบ"}</div>
      </TableCell>
      <TableCell>{formatNumber(item.quantity)}</TableCell>
      <TableCell>{item.unit}</TableCell>
      <TableCell>{formatCurrency(item.unitPrice)}</TableCell>
      <TableCell className="text-right font-semibold">
        {formatCurrency(item.lineTotal)}
      </TableCell>
      <TableCell>
        <Badge variant="secondary" className="h-7">
          บันทึกแล้ว
        </Badge>
      </TableCell>
    </TableRow>
  )
}

function DraftPurchaseTableRow({
  purchase,
  item,
  index,
  store,
  onDelete,
}: {
  purchase: Store["draftPurchasesForDate"][number]
  item: Store["draftPurchasesForDate"][number]["items"][number]
  index: number
  store: Store
  onDelete: (purchaseId: string, itemId: string) => void
}) {
  const ingredient = item.ingredient ?? store.ingredientById.get(item.ingredientId)

  return (
    <TableRow className="bg-amber-50/60">
      <TableCell className="text-center align-top">
        <div className="font-medium">{index + 1}</div>
        <div className="text-xs text-muted-foreground">
          {formatThaiTime(purchase.purchasedAt)}
        </div>
      </TableCell>
      <TableCell>
        <div className="font-medium">{ingredient?.name ?? "วัตถุดิบ"}</div>
        <div className="text-xs text-muted-foreground">
          {ingredient?.supplier || "ไม่ระบุซัพพลายเออร์"}
        </div>
      </TableCell>
      <TableCell>{formatNumber(item.quantity)}</TableCell>
      <TableCell>{item.unit}</TableCell>
      <TableCell>{formatCurrency(item.unitPrice)}</TableCell>
      <TableCell className="text-right font-semibold">
        {formatCurrency(item.lineTotal)}
      </TableCell>
      <TableCell>
        <div className="flex items-center justify-end gap-2">
          <Badge variant="outline" className="h-7 border-amber-200 bg-amber-50 text-amber-800">
            ฉบับร่าง
          </Badge>
          <Button
            variant="ghost"
            size="icon-sm"
            className="text-red-600 hover:bg-red-50 hover:text-red-700"
            onClick={() => onDelete(purchase.id, item.id)}
            disabled={!store.canEditPurchase || store.isPurchaseDraftDeleting}
            title={`ลบรายการ ${index + 1}`}
          >
            {store.isPurchaseDraftDeleting ? (
              <LoaderCircle className="size-4 animate-spin" />
            ) : (
              <X className="size-4" />
            )}
            <span className="sr-only">ลบรายการฉบับร่าง {index + 1}</span>
          </Button>
        </div>
      </TableCell>
    </TableRow>
  )
}

function PurchaseTableRow({
  index,
  item,
  store,
  isDraftSaved = false,
}: {
  index: number
  item: PurchaseItem
  store: Store
  isDraftSaved?: boolean
}) {
  return (
    <TableRow
      className={
        isDraftSaved
          ? "bg-amber-50/60 hover:bg-amber-50/60"
          : undefined
      }
    >
      <TableCell className="text-center align-top">{index + 1}</TableCell>
      <TableCell className="overflow-visible">
        <IngredientSelect
          key={`${item.id}-${item.ingredientId}`}
          item={item}
          store={store}
          className="w-full min-w-0 sm:min-w-0"
        />
      </TableCell>
      <TableCell>
        <BufferedStoreInput
          type="number"
          min="0"
          step="0.01"
          value={item.quantity === 0 ? "" : item.quantity}
          onCommit={(nextValue) =>
            store.updatePurchaseItem(item.id, {
              quantity: toNumber(nextValue),
            })
          }
          className="h-9 w-full px-2 text-sm sm:h-10"
          disabled={!store.canEditPurchase}
        />
      </TableCell>
      <TableCell>
        <BufferedStoreInput
          className="h-9 w-full px-2 text-sm sm:h-10"
          value={item.unit}
          onCommit={(nextValue) =>
            store.updatePurchaseItem(item.id, { unit: nextValue })
          }
          disabled={!store.canEditPurchase}
        />
      </TableCell>
      <TableCell>
        <BufferedStoreInput
          type="number"
          min="0"
          step="0.01"
          value={item.unitPrice === 0 ? "" : item.unitPrice}
          onCommit={(nextValue) =>
            store.updatePurchaseItem(item.id, {
              unitPrice: toNumber(nextValue),
            })
          }
          className="h-9 w-full px-2 text-sm sm:h-10"
          disabled={!store.canEditPurchase}
        />
      </TableCell>
      <TableCell className="text-right font-semibold">
        {lineTotal(item) > 0 ? formatCurrency(lineTotal(item)) : "-"}
      </TableCell>
      <TableCell>
        <Button
          variant="ghost"
          size="icon-lg"
          className="h-9 w-9 text-red-600 hover:bg-red-50 hover:text-red-700 sm:h-11 sm:w-11"
          onClick={() => store.removePurchaseItem(item.id)}
          disabled={!store.canEditPurchase}
          title={`ลบรายการ ${index + 1}`}
        >
          <X className="size-4" />
          <span className="sr-only">ลบรายการ {index + 1}</span>
        </Button>
      </TableCell>
    </TableRow>
  )
}

function IngredientSelect({
  item,
  store,
  className,
  hideMobileLabel = true,
}: {
  item: PurchaseItem
  store: Store
  className?: string
  hideMobileLabel?: boolean
}) {
  const selectedIngredient = store.ingredientById.get(item.ingredientId)
  const [query, setQuery] = useState(
    selectedIngredient?.name ?? item.draftIngredientName ?? ""
  )
  const deferredQuery = useDeferredValue(query)
  const [isOpen, setIsOpen] = useState(false)
  const [isAdding, setIsAdding] = useState(false)
  const [activeSuggestionIndex, setActiveSuggestionIndex] = useState(0)
  const listboxId = `purchase-ingredient-options-${item.id}`
  const { inputAnchorRef, dropdownPosition, updateDropdownPosition } =
    useAnchoredDropdownPosition({
      isOpen,
      desktopMinWidth: 320,
      maxHeight: 320,
      minHeight: 160,
    })
  const exactSearchTerm = normalizeSearch(query)
  const unitTerm = normalizeSearch(item.unit.trim() || "กก.")
  const exactIngredient = store.ingredients.find(
    (ingredient) =>
      normalizeSearch(ingredient.name) === exactSearchTerm &&
      normalizeSearch(ingredient.unit) === unitTerm
  )
  const searchableInventoryRows = useMemo(
    () =>
      store.inventoryRows.map((row) => ({
        item: row,
        name: row.ingredient.name,
        fields: [
          row.ingredient.name,
          row.ingredient.category,
          row.ingredient.supplier,
        ],
      })),
    [store.inventoryRows]
  )
  const matchingSuggestionRows = useMemo(
    () => rankIngredientSearchCandidates(deferredQuery, searchableInventoryRows),
    [deferredQuery, searchableInventoryRows]
  )
  const suggestionRows = deferredQuery.trim()
    ? matchingSuggestionRows.slice(0, 50)
    : matchingSuggestionRows.slice(0, 7)
  const canAddIngredient = Boolean(query.trim()) && !exactIngredient
  const importedSuggestionIngredients = (item.suggestedIngredientIds ?? [])
    .map((ingredientId) => store.ingredientById.get(ingredientId))
    .filter((ingredient): ingredient is NonNullable<typeof ingredient> =>
      Boolean(ingredient)
    )
  const resolvedActiveSuggestionIndex = suggestionRows.length === 0
    ? -1
    : Math.min(Math.max(activeSuggestionIndex, 0), suggestionRows.length - 1)

  function handleSelectIngredient(ingredientId: string) {
    if (!store.canEditPurchase) {
      return
    }

    const ingredient = store.ingredientById.get(ingredientId)

    if (!ingredient) {
      return
    }

    store.updatePurchaseItem(item.id, { ingredientId })
    setQuery(ingredient.name)
    setIsOpen(false)
  }

  async function handleAddIngredient() {
    if (!store.canEditPurchase || isAdding || store.isIngredientSaving) {
      return
    }

    setIsAdding(true)
    const ingredient = await store.addIngredientFromPurchase({
      name: query,
      unit: item.unit,
      unitPrice: item.unitPrice,
    })
    setIsAdding(false)

    if (!ingredient) {
      return
    }

    store.updatePurchaseItem(item.id, { ingredientId: ingredient.id, unitPrice: item.unitPrice })
    setQuery(ingredient.name)
    setIsOpen(false)
  }

  return (
    <div className={cn("relative min-w-72 sm:min-w-80", className)}>
      {!hideMobileLabel && (
        <Label className="mb-1 block text-[0.68rem] leading-tight lg:hidden">ชื่อวัตถุดิบ</Label>
      )}
      <div ref={inputAnchorRef} className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="search"
          name={`purchase-ingredient-search-${item.id}`}
          className="h-11 pl-9 text-base sm:text-sm"
          value={query}
          placeholder="พิมพ์ค้นชื่อวัตถุดิบ"
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="none"
          spellCheck={false}
          data-lpignore="true"
          data-1p-ignore="true"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={isOpen}
          aria-controls={listboxId}
          aria-activedescendant={
            isOpen && resolvedActiveSuggestionIndex >= 0
              ? `${listboxId}-${resolvedActiveSuggestionIndex}`
              : undefined
          }
          disabled={!store.canEditPurchase}
          onFocus={() => {
            if (!store.canEditPurchase) {
              return
            }

            updateDropdownPosition()
            setActiveSuggestionIndex(suggestionRows.length > 0 ? 0 : -1)
            setIsOpen(true)
          }}
          onBlur={() => {
            window.setTimeout(() => setIsOpen(false), 120)
          }}
          onChange={(event) => {
            if (!store.canEditPurchase) {
              return
            }

            const nextQuery = event.target.value
            setQuery(nextQuery)
            store.updatePurchaseItem(item.id, {
              ingredientId: "",
              draftIngredientName: nextQuery,
            })
            setActiveSuggestionIndex(0)
            setIsOpen(true)
          }}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              setIsOpen(false)
              return
            }

            if (event.key === "ArrowDown" || event.key === "ArrowUp") {
              event.preventDefault()
              setIsOpen(true)
              setActiveSuggestionIndex((current) => {
                if (suggestionRows.length === 0) {
                  return -1
                }

                const offset = event.key === "ArrowDown" ? 1 : -1
                const start = current < 0 ? (offset > 0 ? -1 : 0) : current
                const next = (start + offset + suggestionRows.length) % suggestionRows.length

                window.setTimeout(() => {
                  document.getElementById(`${listboxId}-${next}`)?.scrollIntoView({
                    block: "nearest",
                  })
                }, 0)

                return next
              })
              return
            }

            if (
              event.key === "Enter" &&
              isOpen &&
              resolvedActiveSuggestionIndex >= 0 &&
              suggestionRows[resolvedActiveSuggestionIndex]
            ) {
              event.preventDefault()
              handleSelectIngredient(
                suggestionRows[resolvedActiveSuggestionIndex].item.ingredientId
              )
            }
          }}
        />
      </div>

      {!item.ingredientId && item.draftIngredientName?.trim() && (
        <div className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-amber-700">
          <AlertTriangle className="size-3.5 shrink-0" />
          ยังไม่จับคู่กับวัตถุดิบในคลัง
        </div>
      )}

      {!item.ingredientId && importedSuggestionIngredients.length > 0 && (
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <span className="text-xs text-muted-foreground">ใกล้เคียง:</span>
          {importedSuggestionIngredients.map((ingredient) => (
            <button
              key={ingredient.id}
              type="button"
              className="inline-flex min-h-8 items-center rounded-md border border-amber-200 bg-amber-50 px-2 py-1 text-left text-xs font-medium text-amber-900 transition-colors hover:bg-amber-100 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
              onClick={() => handleSelectIngredient(ingredient.id)}
              disabled={!store.canEditPurchase}
              title={`เลือก ${ingredient.name} ${ingredient.unit}`}
            >
              {ingredient.name} · {ingredient.unit}
            </button>
          ))}
        </div>
      )}

      {isOpen && dropdownPosition && typeof document !== "undefined" && createPortal(
        <div
          className="fixed z-50 max-h-80 overflow-auto rounded-lg border border-border bg-popover p-1 text-sm text-popover-foreground shadow-lg"
          style={{
            left: dropdownPosition.left,
            top: dropdownPosition.top,
            width: dropdownPosition.width,
            maxHeight: dropdownPosition.maxHeight,
          }}
        >
          <div id={listboxId} role="listbox" aria-label="คำแนะนำวัตถุดิบ">
            {suggestionRows.map((suggestion, suggestionIndex) => {
              const row = suggestion.item

              return (
                <button
                  key={row.ingredientId}
                  id={`${listboxId}-${suggestionIndex}`}
                  type="button"
                  role="option"
                  aria-selected={suggestionIndex === resolvedActiveSuggestionIndex}
                  className={cn(
                    "flex min-h-12 w-full items-center justify-between gap-3 rounded-md px-3 py-2 text-left hover:bg-muted",
                    (row.ingredientId === item.ingredientId ||
                      suggestionIndex === resolvedActiveSuggestionIndex) && "bg-muted"
                  )}
                  onMouseDown={(event) => event.preventDefault()}
                  onMouseEnter={() => setActiveSuggestionIndex(suggestionIndex)}
                  onClick={() => handleSelectIngredient(row.ingredientId)}
                >
                  <span className="min-w-0">
                    <span className="block truncate font-medium">
                      {row.ingredient.name}
                    </span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {row.ingredient.category} · {row.ingredient.supplier}
                    </span>
                  </span>
                  <span className="flex shrink-0 items-center gap-1.5">
                    {suggestion.isApproximate && (
                      <Badge
                        variant="outline"
                        className="h-6 border-sky-200 bg-sky-50 text-sky-800"
                      >
                        ชื่อใกล้เคียง
                      </Badge>
                    )}
                    <Badge variant="secondary" className="h-6">
                      {row.ingredient.unit}
                    </Badge>
                  </span>
                </button>
              )
            })}
          </div>

          {canAddIngredient && (
            <button
              type="button"
              className="mt-1 flex min-h-12 w-full items-center gap-2 rounded-md border border-dashed border-amber-300 bg-amber-50 px-3 py-2 text-left text-amber-900 hover:bg-amber-100"
              onMouseDown={(event) => event.preventDefault()}
              onClick={handleAddIngredient}
              disabled={isAdding || store.isIngredientSaving}
            >
              {isAdding || store.isIngredientSaving ? (
                <LoaderCircle className="size-4 shrink-0 animate-spin" />
              ) : (
                <Plus className="size-4 shrink-0" />
              )}
              <span className="min-w-0">
                <span className="block font-medium">
                  เพิ่ม “{query.trim()}”
                </span>
                <span className="block text-xs">
                  หน่วย {item.unit.trim() || "กก."} · ราคา{" "}
                  {formatCurrency(item.unitPrice)}
                </span>
              </span>
            </button>
          )}

          {suggestionRows.length === 0 && !canAddIngredient && (
            <div className="px-3 py-3 text-sm text-muted-foreground">
              พิมพ์ชื่อวัตถุดิบเพื่อค้นหาหรือเพิ่มรายการใหม่
            </div>
          )}
        </div>,
        document.body
      )}
    </div>
  )
}

function FieldNumber({
  label,
  value,
  onChange,
  disabled = false,
  blankWhenZero = false,
  clearZeroOnFocus = false,
  allowNegative = false,
}: {
  label: string
  value: number
  onChange: (value: number) => void
  disabled?: boolean
  blankWhenZero?: boolean
  clearZeroOnFocus?: boolean
  allowNegative?: boolean
}) {
  const [isFocused, setIsFocused] = useState(false)
  const shouldShowBlank =
    value === 0 && (blankWhenZero || (clearZeroOnFocus && isFocused))

  return (
    <div>
      <Label className="mb-2 block">{label}</Label>
      <Input
        type="number"
        min={allowNegative ? undefined : 0}
        step="0.01"
        value={shouldShowBlank ? "" : value}
        onChange={(event) => onChange(toNumber(event.target.value))}
        onFocus={() => {
          if (clearZeroOnFocus) setIsFocused(true)
        }}
        onBlur={() => {
          if (clearZeroOnFocus) setIsFocused(false)
        }}
        disabled={disabled}
        className="h-11"
      />
    </div>
  )
}

function UsageView({ store }: { store: Store }) {
  const [usageText, setUsageText] = useState("")
  const [isUsageTextOpen, setIsUsageTextOpen] = useState(false)
  const [usageTextMode, setUsageTextMode] = useState<"inventory" | "ai">(
    "inventory"
  )
  const [usageTextFeedback, setUsageTextFeedback] = useState<{
    kind: "success" | "warning" | "error"
    message: string
    details: string[]
    batchId?: string
  } | null>(null)
  const [isPreparingUsageScan, setIsPreparingUsageScan] = useState(false)
  const [usageScanFeedback, setUsageScanFeedback] = useState<{
    kind: "success" | "warning" | "error"
    message: string
    details: string[]
    batchId?: string
  } | null>(null)
  const usageScanInputRef = useRef<HTMLInputElement | null>(null)
  const [expandedUsageHistoryGroupIds, setExpandedUsageHistoryGroupIds] =
    useState<Set<string>>(() => new Set())
  const [usageHistoryView, setUsageHistoryView] = useState<"mobile" | "table">(
    "mobile"
  )
  const [usageGroupToDelete, setUsageGroupToDelete] =
    useState<UsageHistoryGroup | null>(null)
  const [isExportingUsageImage, setIsExportingUsageImage] = useState(false)
  const [usageExportSelection, setUsageExportSelection] =
    useState<HistoryExportSelection>(() => ({
      dateKey: "",
      excludedGroupIds: new Set(),
    }))
  const draftRows = store.usageItems
  const usageBatches = Array.from(
    draftRows.reduce((groups, item) => {
      const batchId = item.batchId ?? "legacy"
      groups.set(batchId, [...(groups.get(batchId) ?? []), item])
      return groups
    }, new Map<string, UsageDraftItem[]>()),
    ([batchId, items]) => ({
      batchId,
      name: items[0]?.batchName ?? "",
      reason: items[0]?.reason ?? "",
      items,
    })
  )
  const readyRows = draftRows.filter((item) => item.ingredientId && item.quantity > 0)
  const invalidRows = draftRows.filter((item) => {
    if (!item.ingredientId || item.quantity <= 0) {
      return false
    }

    const inventory = store.inventoryRows.find(
      (row) => row.ingredientId === item.ingredientId
    )

    return !inventory
  })
  const usageReasonOptions = Array.from(
    new Set(
      [
        ...store.usageReasons,
        ...store.usageMovements.map((movement) => movement.reason),
      ]
        .map((reason) => reason.trim())
        .filter(Boolean)
    )
  ).sort((left, right) => left.localeCompare(right, "th"))
  const usageHistoryGroups = groupUsageMovementsByBatch(
    store.usageMovements,
    store.ingredientById
  )
  const usageExportDateKey = notificationDayKey(store.usageDate)
  const excludedUsageExportGroupIds =
    usageExportSelection.dateKey === usageExportDateKey
      ? usageExportSelection.excludedGroupIds
      : new Set<string>()
  const selectedUsageExportGroups = usageHistoryGroups.filter(
    (group) => !excludedUsageExportGroupIds.has(group.id)
  )
  const allUsageExportGroupsSelected =
    usageHistoryGroups.length > 0 &&
    selectedUsageExportGroups.length === usageHistoryGroups.length
  const someUsageExportGroupsSelected =
    selectedUsageExportGroups.length > 0 && !allUsageExportGroupsSelected
  const hasUnnamedUsageBatch = usageBatches.some(
    (batch) => !batch.name.trim()
  )
  const allBatchesAreReady =
    usageBatches.length > 0 &&
    usageBatches.every(
      (batch) =>
        Boolean(batch.name.trim()) &&
        Boolean(batch.reason.trim()) &&
        batch.items.some((item) => item.ingredientId && item.quantity > 0)
    )
  const canSubmitUsage =
    store.canEditUsage &&
    allBatchesAreReady &&
    readyRows.length > 0 &&
    invalidRows.length === 0 &&
    !store.isUsageSaving &&
    !store.isUsageScanning &&
    !store.isUsageTextImporting

  async function handleUsageScanFile(file: File) {
    setUsageScanFeedback(null)
    store.clearUsageScanError()
    setIsPreparingUsageScan(true)

    try {
      const image = await preparePurchaseScanImage(file)
      const result = await store.scanUsageImage(image)

      if (!result.ok) {
        setUsageScanFeedback({
          kind: "error",
          message: result.error,
          details: [],
        })
        return
      }

      const details = [
        result.needsReviewCount > 0
          ? `ต้องตรวจและจับคู่ ${result.needsReviewCount} รายการก่อนบันทึก`
          : "จับคู่วัตถุดิบและจำนวนที่ใช้ครบแล้ว",
        ...(result.overStockCount > 0
          ? [`มี ${result.overStockCount} รายการที่จำนวนเกินคงเหลือ กรุณาตรวจสอบ`]
          : []),
        ...(result.dateWarning ? [result.dateWarning] : []),
        ...result.warnings,
      ]
      setUsageScanFeedback({
        kind:
          result.needsReviewCount > 0 ||
          result.overStockCount > 0 ||
          result.dateWarning
            ? "warning"
            : "success",
        message: `เติม “${result.batchName}” จากรูปแล้ว ${result.itemCount} รายการ`,
        details,
        batchId: result.batchId,
      })

      window.setTimeout(() => {
        document
          .querySelector<HTMLElement>(
            `[data-usage-batch-id="${result.batchId}"]`
          )
          ?.scrollIntoView({
            behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
              ? "auto"
              : "smooth",
            block: "center",
          })
      }, 0)
    } catch (error) {
      setUsageScanFeedback({
        kind: "error",
        message:
          error instanceof Error
            ? error.message
            : "ไม่สามารถเตรียมรูปสำหรับสแกนได้",
        details: [],
      })
    } finally {
      setIsPreparingUsageScan(false)
    }
  }

  async function handleUsageTextImport() {
    setUsageTextFeedback(null)
    store.clearUsageTextImportError()
    const result = await store.importUsageText(usageText, usageTextMode)

    if (!result.ok) {
      setUsageTextFeedback({
        kind: "error",
        message: result.error,
        details: [],
      })
      return
    }

    setUsageText("")
    setIsUsageTextOpen(false)
    setUsageTextFeedback({
      kind:
        result.needsReviewCount > 0 || result.overStockCount > 0
          ? "warning"
          : "success",
      message: `สร้าง “${result.batchName}” แล้ว ${result.itemCount} รายการ`,
      details: [
        result.needsReviewCount > 0
          ? `ต้องตรวจสอบ ${result.needsReviewCount} รายการก่อนบันทึก`
          : "จับคู่วัตถุดิบ จำนวน และหน่วยครบแล้ว",
        ...(result.overStockCount > 0
          ? [`มี ${result.overStockCount} รายการที่ยอดใช้รวมเกินคงเหลือ`]
          : []),
        ...result.warnings,
      ],
      batchId: result.batchId,
    })

    window.setTimeout(() => {
      document
        .querySelector<HTMLElement>(`[data-usage-batch-id="${result.batchId}"]`)
        ?.scrollIntoView({
          behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
            ? "auto"
            : "smooth",
          block: "center",
        })
    }, 0)
  }

  async function handleSubmitUsage() {
    const result = await store.submitUsageDraft()

    if (!result.ok) {
      showAppToast({
        id: "usage-submit",
        type: "error",
        title: "บันทึกของใช้ไปไม่สำเร็จ",
        description: result.error ?? "ไม่สามารถบันทึกของใช้ไปได้",
      })
      return
    }

    showAppToast({
      id: "usage-submit",
      type: "success",
      title: "บันทึกของใช้ไปแล้ว",
      description: "ตัดคลังวัตถุดิบเรียบร้อย",
    })
  }

  function handleSaveUsageDraft() {
    const result = store.saveFormDraft("usage")

    showAppToast({
      id: "usage-draft-save",
      type: result.ok ? "info" : "error",
      title: result.ok
        ? "บันทึกร่างไว้ในอุปกรณ์แล้ว"
        : "บันทึกฉบับร่างไม่สำเร็จ",
      description: result.ok
        ? "เมื่อกลับมาหน้านี้ระบบจะกู้รายการให้อัตโนมัติ"
        : (result.error ?? "ไม่สามารถบันทึกฉบับร่างได้"),
    })
  }

  function setUsageExportGroupSelected(groupId: string, selected: boolean) {
    setUsageExportSelection((current) => {
      const excludedGroupIds =
        current.dateKey === usageExportDateKey
          ? new Set(current.excludedGroupIds)
          : new Set<string>()

      if (selected) {
        excludedGroupIds.delete(groupId)
      } else {
        excludedGroupIds.add(groupId)
      }

      return { dateKey: usageExportDateKey, excludedGroupIds }
    })
  }

  function setAllUsageExportGroupsSelected(selected: boolean) {
    setUsageExportSelection({
      dateKey: usageExportDateKey,
      excludedGroupIds: selected
        ? new Set()
        : new Set(usageHistoryGroups.map((group) => group.id)),
    })
  }

  async function handleExportUsageImage() {
    if (selectedUsageExportGroups.length === 0 || isExportingUsageImage) {
      return
    }

    setIsExportingUsageImage(true)

    try {
      const selectedIds = new Set(selectedUsageExportGroups.map((group) => group.id))
      const latestMovements = await store.refreshUsageMovements()
      const exportGroups = groupUsageMovementsByBatch(
        latestMovements,
        store.ingredientById
      ).filter((group) => selectedIds.has(group.id))
      if (exportGroups.length !== selectedIds.size) {
        throw new Error("รายการมีการเปลี่ยนแปลง กรุณาเลือกรอบแล้วบันทึกเป็นรูปอีกครั้ง")
      }
      await saveDailySummaryImages({
        type: "usage",
        branchName: store.activeBranch?.name ?? "-",
        date: store.usageDate,
        groups: exportGroups.map((group) => ({
          title: group.name,
          subtitle: group.movements[0]?.reason
            ? `เหตุผล: ${group.movements[0].reason}`
            : undefined,
          total: group.movements.reduce(
            (total, movement) =>
              total + movement.quantity * movement.unitCost,
            0
          ),
          rows: group.movements.map((movement) => ({
            name:
              movement.ingredient?.name ??
              store.ingredientById.get(movement.ingredientId)?.name ??
              "วัตถุดิบ",
            quantity: movement.quantity,
            unit: movement.unit,
            unitPrice: movement.unitCost,
            price: movement.quantity * movement.unitCost,
          })),
        })),
      })

      showAppToast({
        id: "usage-export",
        type: "info",
        title: `เริ่มดาวน์โหลด ${selectedUsageExportGroups.length} รอบแล้ว`,
        description: "ตรวจสอบโฟลเดอร์ Downloads ในแอปไฟล์",
      })
    } catch (error) {
      showAppToast({
        id: "usage-export",
        type: "error",
        title: "สร้างรูปสรุปไม่สำเร็จ",
        description:
          error instanceof Error
            ? error.message
            : "ไม่สามารถสร้างรูปสรุปของใช้ไปได้",
      })
    } finally {
      setIsExportingUsageImage(false)
    }
  }

  async function handleDeleteSavedUsageBatch() {
    if (!usageGroupToDelete || store.isDailyRecordDeleting) {
      return
    }

    const result = await store.deleteSavedUsageBatch(
      usageGroupToDelete.movements.map((movement) => movement.id)
    )

    if (!result.ok) {
      showAppToast({
        id: "usage-delete",
        type: "error",
        title: "ลบรอบของใช้ไปไม่สำเร็จ",
        description: result.error ?? "ไม่สามารถลบรอบของใช้ไปได้",
      })
      return
    }

    setUsageGroupToDelete(null)
    showAppToast({
      id: "usage-delete",
      type: "success",
      title: "ลบรอบของใช้ไปแล้ว",
      description: "คืนยอดเข้าคลังเรียบร้อยแล้ว",
    })
  }

  function toggleUsageHistoryGroup(groupId: string) {
    setExpandedUsageHistoryGroupIds((current) => {
      const next = new Set(current)

      if (next.has(groupId)) {
        next.delete(groupId)
      } else {
        next.add(groupId)
      }

      return next
    })
  }

  return (
    <div className="space-y-5">
      {store.usageError && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {store.usageError}
        </div>
      )}

      {!store.canEditUsage && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          บัญชีนี้ดูข้อมูลได้ แต่ไม่มีสิทธิ์บันทึกของใช้ไปและตัดคลังวัตถุดิบ
        </div>
      )}

      {(usageScanFeedback || store.usageScanError) && (
        <div
          aria-live="polite"
          className={cn(
            "flex flex-col gap-3 rounded-lg border px-4 py-3 text-sm sm:flex-row sm:items-start sm:justify-between",
            usageScanFeedback?.kind === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : usageScanFeedback?.kind === "warning"
                ? "border-amber-200 bg-amber-50 text-amber-950"
                : "border-red-200 bg-red-50 text-red-900"
          )}
        >
          <div className="flex min-w-0 gap-2.5">
            {usageScanFeedback?.kind === "success" ? (
              <CircleCheck className="mt-0.5 size-4 shrink-0" />
            ) : (
              <AlertTriangle className="mt-0.5 size-4 shrink-0" />
            )}
            <div className="min-w-0">
              <p className="font-medium">
                {usageScanFeedback?.message || store.usageScanError}
              </p>
              {usageScanFeedback && usageScanFeedback.details.length > 0 && (
                <ul className="mt-1 space-y-0.5 text-xs leading-relaxed sm:text-sm">
                  {usageScanFeedback.details.map((detail, index) => (
                    <li key={`${detail}-${index}`}>{detail}</li>
                  ))}
                </ul>
              )}
            </div>
          </div>
          {usageScanFeedback?.batchId && (
            <Button
              variant="outline"
              size="sm"
              className="h-9 shrink-0 bg-background"
              onClick={() => {
                store.removeUsageBatch(usageScanFeedback.batchId ?? "")
                setUsageScanFeedback(null)
              }}
            >
              <Trash2 className="size-4" />
              ลบรอบนี้
            </Button>
          )}
        </div>
      )}

      {(usageTextFeedback || store.usageTextImportError) && (
        <div
          aria-live="polite"
          className={cn(
            "flex flex-col gap-3 rounded-lg border px-4 py-3 text-sm sm:flex-row sm:items-start sm:justify-between",
            usageTextFeedback?.kind === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : usageTextFeedback?.kind === "warning"
                ? "border-amber-200 bg-amber-50 text-amber-950"
                : "border-red-200 bg-red-50 text-red-900"
          )}
        >
          <div className="flex min-w-0 gap-2.5">
            {usageTextFeedback?.kind === "success" ? (
              <CircleCheck className="mt-0.5 size-4 shrink-0" />
            ) : (
              <AlertTriangle className="mt-0.5 size-4 shrink-0" />
            )}
            <div className="min-w-0">
              <p className="font-medium">
                {usageTextFeedback?.message || store.usageTextImportError}
              </p>
              {usageTextFeedback && usageTextFeedback.details.length > 0 && (
                <ul className="mt-1 space-y-0.5 text-xs leading-relaxed sm:text-sm">
                  {usageTextFeedback.details.map((detail, index) => (
                    <li key={`${detail}-${index}`}>{detail}</li>
                  ))}
                </ul>
              )}
            </div>
          </div>
          {usageTextFeedback?.batchId && (
            <Button
              variant="outline"
              size="sm"
              className="h-9 shrink-0 bg-background"
              onClick={() => {
                store.removeUsageBatch(usageTextFeedback.batchId ?? "")
                setUsageTextFeedback(null)
              }}
            >
              <Trash2 className="size-4" />
              ลบรอบนี้
            </Button>
          )}
        </div>
      )}

      <section className="rounded-lg border border-border bg-background p-3 sm:p-5">
        <div className="mb-4 grid gap-3 lg:grid-cols-[1fr_auto] lg:items-end">
          <div>
            <div className="mb-1.5 flex items-center gap-2 sm:mb-2">
              <Minus className="size-4 text-rose-600 sm:size-5" />
              <h2 className="text-base font-semibold sm:text-lg">
                บันทึกของใช้ไป
              </h2>
            </div>
            <p className="text-xs leading-snug text-muted-foreground sm:text-sm">
              เลือกวัตถุดิบและจำนวนที่ใช้ ระบบจะบันทึกประวัติและตัดคลังทันทีเมื่อกดบันทึก
            </p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
            <div className="min-w-52">
              <Label className="mb-2 block">วันที่ใช้</Label>
              <ResponsiveDatePicker
                value={store.usageDate}
                onChange={store.setUsageDate}
              />
            </div>
            <div className="min-w-72">
              <Label className="mb-2 block">เพิ่มรายการด้วย</Label>
              <input
                ref={usageScanInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                tabIndex={-1}
                aria-label="เลือกรูปบิลจากมือถือ"
                onChange={(event) => {
                  const file = event.currentTarget.files?.[0]
                  event.currentTarget.value = ""

                  if (file) {
                    void handleUsageScanFile(file)
                  }
                }}
              />
              <div className="grid grid-cols-2 gap-2">
                <Button
                  type="button"
                  variant={isUsageTextOpen ? "secondary" : "outline"}
                  className={cn("h-11", !isUsageTextOpen && "bg-background")}
                  aria-expanded={isUsageTextOpen}
                  aria-controls="usage-text-import-panel"
                  onClick={() => setIsUsageTextOpen((current) => !current)}
                  disabled={
                    !store.canEditUsage ||
                    store.isUsageTextImporting ||
                    store.isUsageScanning
                  }
                >
                  <List className="size-4" />
                  รายการรวม
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="h-11 bg-background"
                  onClick={() => {
                    setIsUsageTextOpen(false)
                    usageScanInputRef.current?.click()
                  }}
                  disabled={
                    !store.canEditUsage ||
                    isPreparingUsageScan ||
                    store.isUsageScanning ||
                    store.isUsageTextImporting
                  }
                >
                  {isPreparingUsageScan || store.isUsageScanning ? (
                    <>
                      <LoaderCircle className="size-4 animate-spin" />
                      กำลังอ่าน
                    </>
                  ) : (
                    <>
                      <ImageUp className="size-4" />
                      อัปโหลดรูปบิล
                    </>
                  )}
                </Button>
              </div>
            </div>
          </div>
        </div>

        {isUsageTextOpen && (
          <div
            id="usage-text-import-panel"
            className="mb-4 border-t border-border pt-4"
          >
            <div className="mb-3 flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between sm:gap-4">
              <div>
                <Label htmlFor="usage-text-import" className="text-sm font-semibold">
                  รายการรวม
                </Label>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground sm:text-sm">
                  หนึ่งรายการต่อบรรทัด เช่น “หมู 2 กก.”
                </p>
              </div>
              <span className="text-xs text-muted-foreground">
                {usageText.length.toLocaleString("th-TH")}/20,000 ตัวอักษร
              </span>
            </div>
            <Textarea
              id="usage-text-import"
              value={usageText}
              maxLength={20_000}
              rows={5}
              placeholder={"หมู 2 กก.\nน้ำมันพืช 3 ขวด\nผงมะนาวคนอร์"}
              className="min-h-32"
              disabled={!store.canEditUsage || store.isUsageTextImporting}
              onChange={(event) => setUsageText(event.target.value)}
              onKeyDown={(event) => {
                if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
                  event.preventDefault()
                  if (usageText.trim() && !store.isUsageTextImporting) {
                    void handleUsageTextImport()
                  }
                }
              }}
            />
            <div className="mt-3 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
              <Tabs
                value={usageTextMode}
                onValueChange={(value) =>
                  setUsageTextMode(value as "inventory" | "ai")
                }
                className="gap-1"
              >
                <TabsList className="h-10 w-full sm:w-fit" aria-label="วิธีแยกรายการรวม">
                  <TabsTrigger value="inventory" className="h-9 px-3">
                    <Database className="size-4" />
                    ค้นจากคลัง
                  </TabsTrigger>
                  <TabsTrigger value="ai" className="h-9 px-3">
                    <MessageCircle className="size-4" />
                    แยกด้วย AI
                  </TabsTrigger>
                </TabsList>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  {usageTextMode === "inventory"
                    ? "ไม่ใช้ AI: ค้นชื่อที่ตรงหรือใกล้เคียงจากคลังของสาขานี้"
                    : "AI จะช่วยอ่านรูปแบบข้อความที่ไม่สม่ำเสมอ แล้วจับคู่กับคลังอีกครั้ง"}
                </p>
              </Tabs>
              <Button
                type="button"
                className="h-11 w-full lg:w-auto"
                onClick={() => void handleUsageTextImport()}
                disabled={
                  !store.canEditUsage ||
                  !usageText.trim() ||
                  store.isUsageTextImporting
                }
              >
                {store.isUsageTextImporting ? (
                  <>
                    <LoaderCircle className="size-4 animate-spin" />
                    กำลังแยกรายการ
                  </>
                ) : (
                  <>
                    <List className="size-4" />
                    สร้างรอบจากรายการ
                  </>
                )}
              </Button>
            </div>
          </div>
        )}

        <div className="space-y-3">
          {usageBatches.map((batch) => (
            <UsageBatchCard
              key={batch.batchId}
              batchId={batch.batchId}
              name={batch.name}
              reason={batch.reason}
              items={batch.items}
              reasonOptions={usageReasonOptions}
              isDraftSaved={store.isUsageFormDraftSaved}
              store={store}
            />
          ))}

          {usageBatches.length === 0 && (
            <div className="rounded-lg border border-dashed border-border p-5 text-center">
              <p className="text-sm text-muted-foreground">
                ยังไม่มีรายการของใช้ไป กด “เพิ่มรายการแรก” เพื่อเริ่มบันทึก
              </p>
              <Button
                variant="outline"
                className="mt-3 h-10"
                onClick={store.addUsageBatch}
                disabled={!store.canEditUsage}
              >
                <Plus className="size-4" />
                เพิ่มรายการแรก
              </Button>
            </div>
          )}

          {usageBatches.length > 0 && (
            <Button
              variant="outline"
              className="h-11 w-full border-dashed bg-background"
              onClick={store.addUsageBatch}
              disabled={!store.canEditUsage || hasUnnamedUsageBatch}
              title={
                hasUnnamedUsageBatch
                  ? "กรอกชื่อรายการปัจจุบันก่อนเพิ่มรายการถัดไป"
                  : "เพิ่มรายการถัดไป"
              }
            >
              <Plus className="size-4" />
              เพิ่มรายการถัดไป
            </Button>
          )}

          <div className="flex flex-col gap-2 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-muted-foreground sm:text-sm">
              {usageBatches.length > 0
                ? `${usageBatches.length} รอบ · ${readyRows.length} รายการพร้อมบันทึก`
                : "เพิ่มอย่างน้อย 1 รอบก่อนบันทึก"}
            </p>
            <div className="grid w-full grid-cols-2 gap-2 sm:w-52">
              <Button
                type="button"
                variant="outline"
                className="col-span-2 h-11 bg-background text-sm"
                onClick={handleSaveUsageDraft}
                disabled={!store.canEditUsage || store.usageItems.length === 0}
                title="บันทึกรายการที่กรอกไว้ในอุปกรณ์ก่อนออกจากหน้านี้"
              >
                <ReceiptText className="size-4" />
                บันทึกร่าง
              </Button>
              <Button
                className="col-span-2 h-11 text-sm"
                onClick={handleSubmitUsage}
                disabled={!canSubmitUsage}
              >
                {store.isUsageSaving ? (
                  <LoaderCircle className="size-4 animate-spin" />
                ) : (
                  <Save className="size-4" />
                )}
                บันทึก
              </Button>
            </div>
          </div>
        </div>
      </section>

      <section className="overflow-hidden rounded-lg border border-border bg-background">
        <Tabs
          value={usageHistoryView}
          onValueChange={(value) => {
            if (value === "mobile" || value === "table") {
              setUsageHistoryView(value)
            }
          }}
          className="gap-0"
        >
          <div className="flex flex-col gap-3 border-b border-border p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-semibold">ประวัติของใช้ไปวันนี้</h2>
              <p className="text-sm text-muted-foreground">
                รายการของวันที่เลือก แยกตามชื่อรายการและซัพพลายเออร์
              </p>
            </div>
            <div className="flex w-full flex-wrap items-center justify-between gap-2 sm:w-auto sm:justify-end">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 bg-background"
                onClick={() => void handleExportUsageImage()}
                disabled={
                  selectedUsageExportGroups.length === 0 ||
                  isExportingUsageImage
                }
                title={
                  selectedUsageExportGroups.length > 0
                    ? "ดาวน์โหลดเฉพาะรอบที่เลือกเป็นไฟล์ PNG"
                    : "เลือกอย่างน้อย 1 รอบจากประวัติด้านล่าง"
                }
              >
                {isExportingUsageImage ? (
                  <LoaderCircle className="size-3.5 animate-spin" />
                ) : (
                  <Download className="size-3.5" />
                )}
                บันทึกเป็นรูป
              </Button>
              <Badge variant="secondary" className="h-7 shrink-0">
                {store.usageMovements.length} รายการ
              </Badge>
              <TabsList
                className="h-8 w-fit flex-none p-0.5"
                aria-label="รูปแบบการแสดงประวัติของใช้ไป"
              >
                <TabsTrigger value="mobile" className="h-7 px-2 text-xs">
                  <List className="size-3.5" />
                  รายการ
                </TabsTrigger>
                <TabsTrigger value="table" className="h-7 px-2 text-xs">
                  <Table2 className="size-3.5" />
                  ตาราง
                </TabsTrigger>
              </TabsList>
            </div>
          </div>

          {usageHistoryGroups.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/30 px-3 py-2 sm:px-4">
              <HistoryExportCheckbox
                checked={allUsageExportGroupsSelected}
                indeterminate={someUsageExportGroupsSelected}
                label="เลือกรอบทั้งหมด"
                showLabel
                onChange={setAllUsageExportGroupsSelected}
              />
              <span className="text-xs text-muted-foreground sm:text-sm">
                เลือกแล้ว {selectedUsageExportGroups.length} จาก {usageHistoryGroups.length} รอบสำหรับบันทึกเป็นรูป
              </span>
            </div>
          )}

          <TabsContent value="mobile">
            <div className="divide-y divide-border">
              {usageHistoryGroups.map((group) => (
                <UsageHistoryMobileGroup
                  key={group.id}
                  group={group}
                  expanded={expandedUsageHistoryGroupIds.has(group.id)}
                  onToggle={() => toggleUsageHistoryGroup(group.id)}
                  selected={!excludedUsageExportGroupIds.has(group.id)}
                  onSelectedChange={(selected) =>
                    setUsageExportGroupSelected(group.id, selected)
                  }
                  canDelete={store.canDeleteUsageRecords}
                  isDeleting={store.isDailyRecordDeleting}
                  onDelete={() => setUsageGroupToDelete(group)}
                />
              ))}
              {store.usageMovements.length === 0 && (
                <div className="px-4 py-8 text-center text-sm text-muted-foreground">
                  {store.isUsageMovementsLoading
                    ? "กำลังโหลดประวัติของใช้ไป"
                    : "ยังไม่มีรายการของใช้ไปในวันที่เลือก"}
                </div>
              )}
            </div>
          </TabsContent>

          <TabsContent value="table">
            <div className="table-scroll">
              <FreezableTable className="min-w-[44rem] text-sm">
                <TableHeader>
                  <TableRow>
                    <TableHead>วัตถุดิบ</TableHead>
                    <TableHead className="text-right">จำนวน</TableHead>
                    <TableHead>ผู้บันทึก</TableHead>
                    <TableHead>เหตุผล</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {usageHistoryGroups.map((group) => (
                    <Fragment key={group.id}>
                      <UsageHistoryGroupHeader
                        name={group.name}
                        count={group.movements.length}
                        receiptImagePath={group.receiptImagePath}
                        selected={!excludedUsageExportGroupIds.has(group.id)}
                        onSelectedChange={(selected) =>
                          setUsageExportGroupSelected(group.id, selected)
                        }
                        canDelete={store.canDeleteUsageRecords}
                        isDeleting={store.isDailyRecordDeleting}
                        onDelete={() => setUsageGroupToDelete(group)}
                      />
                      {group.supplierGroups.map((supplierGroup) => (
                        <Fragment key={`${group.id}-${supplierGroup.supplier}`}>
                          <UsageSupplierGroupHeader
                            supplier={supplierGroup.supplier}
                            count={supplierGroup.movements.length}
                          />
                          {supplierGroup.movements.map((movement) => (
                            <UsageHistoryTableRow
                              key={movement.id}
                              movement={movement}
                            />
                          ))}
                        </Fragment>
                      ))}
                    </Fragment>
                  ))}
                  {store.usageMovements.length === 0 && (
                    <TableRow>
                      <TableCell
                        colSpan={4}
                        className="h-16 text-center text-sm text-muted-foreground"
                      >
                        {store.isUsageMovementsLoading
                          ? "กำลังโหลดประวัติของใช้ไป"
                          : "ยังไม่มีรายการของใช้ไปในวันที่เลือก"}
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </FreezableTable>
            </div>
          </TabsContent>
        </Tabs>
      </section>

      <PermanentDeleteDialog
        open={Boolean(usageGroupToDelete)}
        title="ลบรอบของใช้ไปถาวร"
        itemName={usageGroupToDelete?.name ?? ""}
        consequence="ระบบจะลบรายการและรูปหลักฐานของรอบนี้ แล้วคืนจำนวนกับต้นทุนกลับเข้าคลังวัตถุดิบ"
        isDeleting={store.isDailyRecordDeleting}
        onOpenChange={(open) => {
          if (!open) {
            setUsageGroupToDelete(null)
          }
        }}
        onConfirm={() => void handleDeleteSavedUsageBatch()}
      />
    </div>
  )
}

function groupUsageMovementsByBatch(
  movements: UsageHistoryMovement[],
  ingredientById: Store["ingredientById"]
): UsageHistoryGroup[] {
  const groupsByBatch = new Map<
    string,
    Omit<UsageHistoryGroup, "supplierGroups">
  >()

  for (const movement of movements) {
    const batchName = movement.batchName.trim()
    const legacyGroupKey = movement.reason.trim() || "legacy"
    const groupId =
      movement.batchId ||
      `${batchName || legacyGroupKey}-${movement.occurredAt}`
    const existingGroup = groupsByBatch.get(groupId)

    if (existingGroup) {
      existingGroup.movements.push(movement)
      existingGroup.receiptImagePath ??= movement.receiptImagePath
    } else {
      groupsByBatch.set(groupId, {
        id: groupId,
        name: batchName || "ไม่ระบุชื่อรายการ",
        receiptImagePath: movement.receiptImagePath,
        movements: [movement],
      })
    }
  }

  return Array.from(groupsByBatch.values()).map((group) => {
    const groupsBySupplier = new Map<string, UsageHistorySupplierGroup>()

    for (const movement of group.movements) {
      const ingredient =
        movement.ingredient ?? ingredientById.get(movement.ingredientId)
      const supplier =
        ingredient?.supplier.trim() || "ไม่ระบุซัพพลายเออร์"
      const existingSupplierGroup = groupsBySupplier.get(supplier)

      if (existingSupplierGroup) {
        existingSupplierGroup.movements.push(movement)
      } else {
        groupsBySupplier.set(supplier, {
          supplier,
          movements: [movement],
        })
      }
    }

    return {
      ...group,
      supplierGroups: Array.from(groupsBySupplier.values()),
    }
  })
}

function UsageHistoryMobileGroup({
  group,
  expanded,
  onToggle,
  selected,
  onSelectedChange,
  canDelete,
  isDeleting,
  onDelete,
}: {
  group: UsageHistoryGroup
  expanded: boolean
  onToggle: () => void
  selected: boolean
  onSelectedChange: (selected: boolean) => void
  canDelete: boolean
  isDeleting: boolean
  onDelete: () => void
}) {
  return (
    <section>
      <div
        className={cn(
          "flex min-h-14 items-center transition-colors hover:bg-sky-50",
          selected ? "bg-sky-50/70" : "bg-muted/30"
        )}
      >
        <div className="ml-2 shrink-0">
          <HistoryExportCheckbox
            checked={selected}
            label={`เลือกรอบ ${group.name} สำหรับบันทึกเป็นรูป`}
            onChange={onSelectedChange}
          />
        </div>
        <button
          type="button"
          className="flex min-h-14 min-w-0 flex-1 items-center justify-between gap-3 px-2 py-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:px-4"
          onClick={onToggle}
          aria-expanded={expanded}
        >
          <span className="flex min-w-0 items-center gap-2">
            <ReceiptText className="size-4 shrink-0 text-sky-700" />
            <span className="min-w-0">
              <span className="block truncate font-semibold text-sky-950">
                {group.name}
              </span>
              <span className="mt-0.5 block text-xs text-sky-800">
                {group.movements.length} รายการ
              </span>
            </span>
          </span>
          <ChevronDown
            className={cn(
              "size-4 shrink-0 text-sky-800 transition-transform",
              expanded && "rotate-180"
            )}
          />
        </button>
        {(group.receiptImagePath || canDelete) && (
          <div className="mr-3 flex shrink-0 items-center gap-1">
            {group.receiptImagePath && (
              <PurchaseReceiptImageLink
                receiptImagePath={group.receiptImagePath}
                className="shrink-0 border-sky-200 text-sky-950"
              />
            )}
            {canDelete && (
              <Button
                type="button"
                variant="ghost"
                size="icon-lg"
                className="size-9 text-red-600 hover:bg-red-100 hover:text-red-700"
                onClick={onDelete}
                disabled={isDeleting}
                title={`ลบรอบ ${group.name}`}
              >
                <Trash2 className="size-4" />
                <span className="sr-only">ลบรอบ {group.name}</span>
              </Button>
            )}
          </div>
        )}
      </div>

      {expanded && (
        <div className="border-t border-border">
          {group.supplierGroups.map((supplierGroup) => (
            <section key={`${group.id}-${supplierGroup.supplier}`}>
              <div className="flex min-h-11 items-center gap-2 bg-muted/60 px-4 py-2.5">
                <Building2 className="size-4 shrink-0 text-muted-foreground" />
                <span className="min-w-0 flex-1 truncate text-sm font-medium">
                  {supplierGroup.supplier}
                </span>
                <Badge variant="outline" className="h-6 shrink-0 bg-background text-xs">
                  {supplierGroup.movements.length}
                </Badge>
              </div>

              <div className="divide-y divide-border">
                {supplierGroup.movements.map((movement) => (
                  <article key={movement.id} className="px-4 py-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 font-medium">
                        {movement.ingredient?.name ?? "วัตถุดิบ"}
                      </div>
                      <div className="shrink-0 text-right font-semibold">
                        {formatNumber(movement.quantity)} {movement.unit}
                      </div>
                    </div>
                    <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 text-sm">
                      <div>
                        <dt className="text-xs text-muted-foreground">คงเหลือหลังบันทึก</dt>
                        <dd className="mt-0.5 font-medium">
                          {formatNumber(movement.afterQuantity)} {movement.unit}
                        </dd>
                      </div>
                      <div className="text-right">
                        <dt className="text-xs text-muted-foreground">ผู้บันทึก</dt>
                        <dd className="mt-0.5 font-medium">
                          {movement.createdByName}
                        </dd>
                      </div>
                      <div className="col-span-2 border-t border-border pt-2">
                        <dt className="text-xs text-muted-foreground">เหตุผล</dt>
                        <dd className="mt-0.5 break-words font-medium">
                          {movement.reason || "ไม่ระบุ"}
                        </dd>
                      </div>
                    </dl>
                  </article>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </section>
  )
}

function UsageHistoryGroupHeader({
  name,
  count,
  receiptImagePath,
  selected,
  onSelectedChange,
  canDelete,
  isDeleting,
  onDelete,
}: {
  name: string
  count: number
  receiptImagePath: string | null
  selected: boolean
  onSelectedChange: (selected: boolean) => void
  canDelete: boolean
  isDeleting: boolean
  onDelete: () => void
}) {
  return (
    <TableRow
      className={cn(
        selected
          ? "bg-sky-50/80 hover:bg-sky-50/80"
          : "bg-muted/30 hover:bg-muted/40"
      )}
    >
      <TableCell colSpan={4} className="px-3 py-2 sm:px-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2">
            <HistoryExportCheckbox
              checked={selected}
              label={`เลือกรอบ ${name} สำหรับบันทึกเป็นรูป`}
              onChange={onSelectedChange}
            />
            <ReceiptText className="size-4 shrink-0 text-sky-700" />
            <span className="truncate font-semibold text-sky-950">{name}</span>
            <Badge variant="secondary" className="h-6 shrink-0">
              {count} รายการ
            </Badge>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            {receiptImagePath && (
              <PurchaseReceiptImageLink receiptImagePath={receiptImagePath} />
            )}
            {canDelete && (
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                className="text-red-600 hover:bg-red-100 hover:text-red-700"
                onClick={onDelete}
                disabled={isDeleting}
                title={`ลบรอบ ${name}`}
              >
                <Trash2 className="size-4" />
                <span className="sr-only">ลบรอบ {name}</span>
              </Button>
            )}
          </div>
        </div>
      </TableCell>
    </TableRow>
  )
}

function UsageSupplierGroupHeader({
  supplier,
  count,
}: {
  supplier: string
  count: number
}) {
  return (
    <TableRow className="bg-muted/60 hover:bg-muted/60">
      <TableCell colSpan={4} className="px-3 py-2 sm:px-4">
        <div className="flex items-center gap-2 pl-3 sm:pl-6">
          <Building2 className="size-4 shrink-0 text-muted-foreground" />
          <span className="truncate text-sm font-medium">{supplier}</span>
          <Badge variant="outline" className="h-6 shrink-0 bg-background text-xs">
            {count} รายการ
          </Badge>
        </div>
      </TableCell>
    </TableRow>
  )
}

function UsageHistoryTableRow({
  movement,
}: {
  movement: UsageHistoryMovement
}) {
  return (
    <TableRow className="bg-muted/30">
      <TableCell>
        <div className="font-medium">
          {movement.ingredient?.name ?? "วัตถุดิบ"}
        </div>
        <div className="text-xs text-muted-foreground">
          หลังตัดเหลือ {formatNumber(movement.afterQuantity)} {movement.unit}
        </div>
      </TableCell>
      <TableCell className="text-right font-semibold">
        {formatNumber(movement.quantity)} {movement.unit}
      </TableCell>
      <TableCell>{movement.createdByName}</TableCell>
      <TableCell className="max-w-80 truncate">
        {movement.reason || "-"}
      </TableCell>
    </TableRow>
  )
}

function UsageBatchCard({
  batchId,
  name,
  reason,
  items,
  reasonOptions,
  isDraftSaved,
  store,
}: {
  batchId: string
  name: string
  reason: string
  items: UsageDraftItem[]
  reasonOptions: string[]
  isDraftSaved: boolean
  store: Store
}) {
  const isDesktopLayout = useDesktopLayout()

  return (
    <div
      data-usage-batch-id={batchId}
      className={cn(
        "min-w-0 overflow-hidden rounded-lg border bg-background",
        isDraftSaved ? "border-amber-200" : "border-border"
      )}
    >
      <div
        className={cn(
          "flex flex-col gap-3 border-b p-3 sm:flex-row sm:items-center sm:justify-between",
          isDraftSaved
            ? "border-amber-200 bg-amber-50/70"
            : "border-border bg-background"
        )}
      >
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <ReceiptText
            className={cn(
              "size-4 shrink-0",
              isDraftSaved ? "text-amber-700" : "text-muted-foreground"
            )}
          />
          <BufferedStoreInput
            value={name}
            onCommit={(nextName) =>
              store.renameUsageBatch(batchId, nextName)
            }
            className="h-10 min-w-0 flex-1 bg-background font-semibold sm:max-w-64"
            placeholder="ชื่อรายการ"
            aria-label="ชื่อรายการของใช้ไป"
            disabled={!store.canEditUsage}
          />
          <Badge variant="secondary" className="hidden h-6 shrink-0 text-xs sm:inline-flex">
            {items.length} รายการ
          </Badge>
          {isDraftSaved && (
            <Badge
              variant="outline"
              className="h-6 shrink-0 border-amber-200 bg-amber-50 text-xs text-amber-800"
            >
              ฉบับร่าง
            </Badge>
          )}
        </div>
        <div className="grid grid-cols-[1fr_auto] gap-2 sm:flex sm:justify-end">
          <Button
            variant="outline"
            className="h-11 bg-background sm:h-10"
            onClick={() => store.addUsageItemToBatch(batchId)}
            disabled={!store.canEditUsage}
          >
            <Plus className="size-4" />
            เพิ่มรายการ
          </Button>
          <Button
            variant="outline"
            size="icon-lg"
            className="h-11 w-11 border-red-200 bg-background text-red-600 hover:bg-red-50 hover:text-red-700 sm:h-10 sm:w-10"
            onClick={() => store.removeUsageBatch(batchId)}
            disabled={!store.canEditUsage}
            title="ลบกลุ่มนี้"
          >
            <Trash2 className="size-4" />
            <span className="sr-only">ลบกลุ่มนี้</span>
          </Button>
        </div>
      </div>

      <div
        className={cn(
          "border-b p-3 sm:p-4",
          !reason.trim()
            ? "border-amber-200 bg-amber-50/45"
            : isDraftSaved
            ? "border-amber-200 bg-amber-50/20"
            : "border-border bg-background"
        )}
      >
        <Label className="mb-2 block text-sm">เหตุผลรวมของรายการนี้</Label>
        <UsageReasonCombobox
          value={reason}
          options={reasonOptions}
          onChange={(value) => store.updateUsageBatchReason(batchId, value)}
          disabled={!store.canEditUsage || store.isUsageSaving}
        />
        <p
          className={cn(
            "mt-2 text-xs",
            reason.trim() ? "text-muted-foreground" : "font-medium text-amber-800"
          )}
        >
          {reason.trim()
            ? "เหตุผลนี้จะใช้กับวัตถุดิบทุกรายการในกลุ่มนี้"
            : "กรุณาเลือกเหตุผลรวมก่อนบันทึก"}
        </p>
      </div>

      {isDesktopLayout ? (
        <div className="table-scroll">
          <FreezableTable className="w-full min-w-[48rem] table-fixed text-xs sm:text-sm">
            <colgroup>
              <col className="w-10" />
              <col className="w-50" />
              <col className="w-20" />
              <col className="w-20" />
              <col className="w-14" />
              <col className="w-24" />
              <col className="w-20" />
              <col className="w-12" />
            </colgroup>
            <TableHeader>
              <TableRow>
                <TableHead className="text-center">#</TableHead>
                <TableHead>วัตถุดิบ</TableHead>
                <TableHead className="text-right">คงเหลือ</TableHead>
                <TableHead>จำนวนที่ใช้</TableHead>
                <TableHead>หน่วย</TableHead>
                <TableHead className="text-right">ต้นทุน/หน่วย</TableHead>
                <TableHead className="text-right">หลังบันทึก</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((item, index) => (
                <UsageDraftTableRow
                  key={item.id}
                  index={index}
                  item={item}
                  isDraftSaved={isDraftSaved}
                  store={store}
                />
              ))}
            </TableBody>
          </FreezableTable>
        </div>
      ) : (
        <div
          className={cn(
            "divide-y",
            isDraftSaved ? "divide-amber-200" : "divide-border"
          )}
        >
          {items.map((item, index) => (
            <UsageMobileItem
              key={item.id}
              index={index}
              item={item}
              isDraftSaved={isDraftSaved}
              store={store}
            />
          ))}
        </div>
      )}
    </div>
  )
}

function UsageReasonCombobox({
  value,
  options,
  onChange,
  disabled = false,
}: {
  value: string
  options: string[]
  onChange: (value: string) => void
  disabled?: boolean
}) {
  const [isOpen, setIsOpen] = useState(false)
  const [query, setQuery] = useState(value)
  const deferredQuery = useDeferredValue(query)
  const [customReasons, setCustomReasons] = useState<string[]>(
    loadCustomUsageReasons
  )
  const reasonInputRef = useRef<HTMLInputElement | null>(null)
  const onChangeRef = useRef(onChange)
  const externalValueRef = useRef(value)
  const commitTimerRef = useRef<number | null>(null)
  const { inputAnchorRef, dropdownPosition, updateDropdownPosition } =
    useAnchoredDropdownPosition({
      isOpen,
      desktopMinWidth: 320,
      maxHeight: 280,
      minHeight: 120,
    })
  useEffect(() => {
    onChangeRef.current = onChange
  }, [onChange])

  useEffect(() => {
    externalValueRef.current = value

    if (document.activeElement !== reasonInputRef.current) {
      setQuery(value)
    }
  }, [value])

  useEffect(
    () => () => {
      if (commitTimerRef.current !== null) {
        window.clearTimeout(commitTimerRef.current)
      }
    },
    []
  )

  function commitReason(nextValue: string) {
    if (commitTimerRef.current !== null) {
      window.clearTimeout(commitTimerRef.current)
      commitTimerRef.current = null
    }

    if (nextValue !== externalValueRef.current) {
      onChangeRef.current(nextValue)
    }
  }

  function updateReason(nextValue: string) {
    setQuery(nextValue)

    if (commitTimerRef.current !== null) {
      window.clearTimeout(commitTimerRef.current)
    }

    commitTimerRef.current = window.setTimeout(
      () => commitReason(nextValue),
      300
    )
  }

  const searchTerm = normalizeSearch(deferredQuery)
  const allReasons = Array.from(
    new Set(
      [...options, ...customReasons]
        .map((reason) => reason.trim())
        .filter(Boolean)
    )
  ).sort((left, right) => left.localeCompare(right, "th"))
  const filteredReasons = allReasons
    .filter((reason) => !searchTerm || normalizeSearch(reason).includes(searchTerm))
    .sort((left, right) => {
      const leftName = normalizeSearch(left)
      const rightName = normalizeSearch(right)
      const leftStarts = leftName.startsWith(searchTerm) ? 0 : 1
      const rightStarts = rightName.startsWith(searchTerm) ? 0 : 1

      if (leftStarts !== rightStarts) {
        return leftStarts - rightStarts
      }

      return left.localeCompare(right, "th")
    })
    .slice(0, 8)
  const cleanValue = query.trim()
  const hasExactReason = allReasons.some(
    (reason) => normalizeSearch(reason) === normalizeSearch(cleanValue)
  )
  const canAddReason = Boolean(cleanValue) && !hasExactReason

  function persistCustomReasons(nextReasons: string[]) {
    setCustomReasons(nextReasons)

    if (typeof window === "undefined") {
      return
    }

    try {
      window.localStorage.setItem(
        customUsageReasonsKey,
        JSON.stringify(nextReasons)
      )
    } catch {
      // Remembering custom reasons is a convenience, not required to submit.
    }
  }

  function selectReason(reason: string) {
    setQuery(reason)
    commitReason(reason)
    setIsOpen(false)
  }

  function addCurrentReason() {
    if (!canAddReason) {
      return
    }

    const nextReason = cleanValue
    const nextReasons = Array.from(new Set([...customReasons, nextReason]))

    persistCustomReasons(nextReasons)
    selectReason(nextReason)
  }

  return (
    <div className="relative">
      <div ref={inputAnchorRef} className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          ref={reasonInputRef}
          type="search"
          className="h-10 bg-background pl-9 pr-3"
          value={query}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="none"
          spellCheck={false}
          data-lpignore="true"
          data-1p-ignore="true"
          onFocus={() => {
            updateDropdownPosition()
            setIsOpen(true)
          }}
          onBlur={() => {
            commitReason(query)
            window.setTimeout(() => setIsOpen(false), 120)
          }}
          onChange={(event) => {
            updateReason(event.target.value)
            setIsOpen(true)
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter" && canAddReason) {
              event.preventDefault()
              addCurrentReason()
            }
          }}
          placeholder="ระบุเหตุผล"
          disabled={disabled}
        />
      </div>

      {isOpen && dropdownPosition && typeof document !== "undefined" && createPortal(
        <div
          className="fixed z-50 overflow-auto rounded-lg border border-border bg-popover p-1 text-sm text-popover-foreground shadow-lg"
          style={{
            left: dropdownPosition.left,
            top: dropdownPosition.top,
            width: dropdownPosition.width,
            maxHeight: dropdownPosition.maxHeight,
          }}
        >
          {filteredReasons.map((reason) => (
            <button
              key={reason}
              type="button"
              className={cn(
                "flex min-h-10 w-full items-center justify-between gap-3 rounded-md px-3 py-2 text-left text-sm hover:bg-muted",
                normalizeSearch(reason) === normalizeSearch(query) && "bg-muted"
              )}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => selectReason(reason)}
            >
              <span className="min-w-0 truncate font-medium">{reason}</span>
              {customReasons.includes(reason) && (
                <Badge variant="secondary" className="h-6 shrink-0 text-xs">
                  เพิ่มเอง
                </Badge>
              )}
            </button>
          ))}

          {canAddReason && (
            <button
              type="button"
              className="mt-1 flex min-h-10 w-full items-center gap-2 rounded-md border border-dashed border-sky-300 bg-sky-50 px-3 py-2 text-left text-sm text-sky-900 hover:bg-sky-100"
              onMouseDown={(event) => event.preventDefault()}
              onClick={addCurrentReason}
            >
              <Plus className="size-4 shrink-0" />
              <span className="min-w-0 truncate">
                เพิ่มเหตุผล “{cleanValue}”
              </span>
            </button>
          )}

          {filteredReasons.length === 0 && !canAddReason && (
            <div className="px-3 py-3 text-sm text-muted-foreground">
              พิมพ์เพื่อค้นหาหรือเพิ่มเหตุผลใหม่
            </div>
          )}
        </div>,
        document.body
      )}
    </div>
  )
}

function UsageMobileItem({
  index,
  item,
  isDraftSaved,
  store,
}: {
  index: number
  item: UsageDraftItem
  isDraftSaved: boolean
  store: Store
}) {
  const inventoryRow = store.inventoryRows.find(
    (row) => row.ingredientId === item.ingredientId
  )
  const totalDraftUsage = store.usageItems
    .filter((draftItem) => draftItem.ingredientId === item.ingredientId)
    .reduce((total, draftItem) => total + draftItem.quantity, 0)
  const afterQuantity = inventoryRow
    ? inventoryRow.onHand - totalDraftUsage
    : 0
  const isOverStock = Boolean(
    inventoryRow && totalDraftUsage > inventoryRow.onHand
  )

  return (
    <div
      className={cn(
        "space-y-3 p-3",
        isDraftSaved ? "bg-amber-50/30" : "bg-background",
        isOverStock && "bg-red-50/60"
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <Badge variant="secondary" className="h-6">
          รายการ {index + 1}
        </Badge>
        <Button
          variant="ghost"
          size="icon-lg"
          className="h-10 w-10 text-red-600 hover:bg-red-50 hover:text-red-700"
          onClick={() => store.removeUsageItem(item.id)}
          disabled={!store.canEditUsage}
          title={`ลบรายการ ${index + 1}`}
        >
          <X className="size-4" />
          <span className="sr-only">ลบรายการของใช้ไป {index + 1}</span>
        </Button>
      </div>

      <div>
        <Label className="mb-1.5 block text-xs">ชื่อวัตถุดิบ</Label>
        <UsageIngredientSelect
          key={`${item.id}-${item.ingredientId}`}
          value={item.ingredientId}
          initialQuery={item.draftIngredientName}
          store={store}
          onChange={(ingredientId) =>
            store.updateUsageItem(item.id, {
              ingredientId,
              draftIngredientName: undefined,
            })
          }
          onQueryChange={(nextQuery) =>
            store.updateUsageItem(item.id, {
              ingredientId: "",
              draftIngredientName: nextQuery,
            })
          }
          disabled={!store.canEditUsage}
          className="w-full min-w-0"
        />
        {!item.ingredientId && item.draftIngredientName?.trim() && (
          <div className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-amber-700">
            <AlertTriangle className="size-3.5 shrink-0" />
            ยังไม่จับคู่กับวัตถุดิบในคลัง
          </div>
        )}
        <UsageImportAssistance item={item} store={store} />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label className="mb-1.5 block text-xs">จำนวนที่ใช้</Label>
          <BufferedStoreInput
            type="number"
            min="0"
            step="0.01"
            className="h-11"
            value={item.quantity === 0 ? "" : item.quantity}
            onCommit={(nextValue) =>
              store.updateUsageItem(item.id, {
                quantity: toNumber(nextValue),
              })
            }
            disabled={!store.canEditUsage}
          />
        </div>
        <div>
          <Label className="mb-1.5 block text-xs">หน่วย</Label>
          <div className="flex h-11 items-center rounded-lg border border-border bg-muted/30 px-3 text-sm">
            {inventoryRow?.ingredient.unit ?? "-"}
          </div>
        </div>
        <div className="col-span-2 flex items-center justify-between gap-3 text-sm">
          <span className="text-muted-foreground">ต้นทุน/หน่วย</span>
          <span className="font-medium tabular-nums">
            {inventoryRow ? formatCurrency(inventoryRow.costPerUnit) : "-"}
          </span>
        </div>
      </div>

      <div
        className={cn(
          "grid grid-cols-2 gap-3 rounded-lg bg-muted/30 px-3 py-2.5 text-sm",
          isOverStock && "bg-red-100/70 text-red-900"
        )}
      >
        <div>
          <div className="text-xs text-muted-foreground">คงเหลือ</div>
          <div className="font-medium">
            {inventoryRow
              ? `${formatNumber(inventoryRow.onHand)} ${inventoryRow.ingredient.unit}`
              : "-"}
          </div>
        </div>
        <div className="text-right">
          <div className="text-xs text-muted-foreground">หลังบันทึก</div>
          <div className="font-semibold">
            {inventoryRow
              ? `${formatNumber(afterQuantity)} ${inventoryRow.ingredient.unit}`
              : "-"}
          </div>
        </div>
      </div>
    </div>
  )
}

function UsageDraftTableRow({
  index,
  item,
  isDraftSaved,
  store,
}: {
  index: number
  item: UsageDraftItem
  isDraftSaved: boolean
  store: Store
}) {
  const inventoryRow = store.inventoryRows.find(
    (row) => row.ingredientId === item.ingredientId
  )
  const totalDraftUsage = store.usageItems
    .filter((draftItem) => draftItem.ingredientId === item.ingredientId)
    .reduce((total, draftItem) => total + draftItem.quantity, 0)
  const afterQuantity = inventoryRow
    ? inventoryRow.onHand - totalDraftUsage
    : 0
  const isOverStock = Boolean(
    inventoryRow && totalDraftUsage > inventoryRow.onHand
  )

  return (
    <TableRow
      className={cn(
        isDraftSaved
          ? "bg-amber-50/60 hover:bg-amber-50/60"
          : "bg-background hover:bg-muted/30",
        isOverStock && "bg-red-50/60 hover:bg-red-50/60"
      )}
    >
      <TableCell className="text-center align-top">
        {index + 1}
      </TableCell>
      <TableCell className="align-top">
        <UsageIngredientSelect
          key={`${item.id}-${item.ingredientId}`}
          value={item.ingredientId}
          initialQuery={item.draftIngredientName}
          store={store}
          onChange={(ingredientId) =>
            store.updateUsageItem(item.id, {
              ingredientId,
              draftIngredientName: undefined,
            })
          }
          onQueryChange={(nextQuery) =>
            store.updateUsageItem(item.id, {
              ingredientId: "",
              draftIngredientName: nextQuery,
            })
          }
          disabled={!store.canEditUsage}
          className="w-full min-w-0"
        />
        {!item.ingredientId && item.draftIngredientName?.trim() && (
          <div className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-amber-700">
            <AlertTriangle className="size-3.5 shrink-0" />
            ยังไม่จับคู่กับวัตถุดิบในคลัง
          </div>
        )}
        <UsageImportAssistance item={item} store={store} />
      </TableCell>
      <TableCell className="text-right">
        {inventoryRow
          ? `${formatNumber(inventoryRow.onHand)} ${inventoryRow.ingredient.unit}`
          : "-"}
      </TableCell>
      <TableCell>
        <BufferedStoreInput
          type="number"
          min="0"
          step="0.01"
          className="h-9 w-full px-2 text-sm sm:h-10"
          value={item.quantity === 0 ? "" : item.quantity}
          onCommit={(nextValue) =>
            store.updateUsageItem(item.id, {
              quantity: toNumber(nextValue),
            })
          }
          disabled={!store.canEditUsage}
        />
      </TableCell>
      <TableCell>
        {inventoryRow?.ingredient.unit ?? "-"}
      </TableCell>
      <TableCell className="text-right tabular-nums">
        {inventoryRow ? formatCurrency(inventoryRow.costPerUnit) : "-"}
      </TableCell>
      <TableCell
        className={cn(
          "text-right font-semibold",
          isOverStock && "text-red-700"
        )}
      >
        {inventoryRow
          ? `${formatNumber(afterQuantity)} ${inventoryRow.ingredient.unit}`
          : "-"}
      </TableCell>
      <TableCell className="text-right">
        <Button
          variant="ghost"
          size="icon-sm"
          className="text-red-600 hover:bg-red-50 hover:text-red-700"
          onClick={() => store.removeUsageItem(item.id)}
          disabled={!store.canEditUsage}
          title={`ลบรายการ ${index + 1}`}
        >
          <X className="size-4" />
          <span className="sr-only">ลบรายการของใช้ไป {index + 1}</span>
        </Button>
      </TableCell>
    </TableRow>
  )
}

function UsageImportAssistance({
  item,
  store,
}: {
  item: UsageDraftItem
  store: Store
}) {
  const suggestedRows = (item.suggestedIngredientIds ?? [])
    .map((ingredientId) =>
      store.inventoryRows.find((row) => row.ingredientId === ingredientId)
    )
    .filter((row): row is InventoryRow => Boolean(row))
  const warnings = (item.importWarnings ?? []).filter(
    (warning) => warning !== "ยังไม่จับคู่กับวัตถุดิบในคลัง"
  )

  if (suggestedRows.length === 0 && warnings.length === 0) {
    return null
  }

  return (
    <div className="mt-2 space-y-1.5">
      {suggestedRows.length > 0 && (
        <div>
          <p className="mb-1 text-xs text-muted-foreground">อาจหมายถึง</p>
          <div className="flex flex-wrap gap-1.5">
            {suggestedRows.map((row) => (
              <Button
                key={row.ingredientId}
                type="button"
                variant="outline"
                size="sm"
                className="h-8 max-w-full bg-sky-50 px-2.5 text-xs text-sky-900 hover:bg-sky-100"
                onClick={() =>
                  store.updateUsageItem(item.id, {
                    ingredientId: row.ingredientId,
                    draftIngredientName: undefined,
                  })
                }
                disabled={!store.canEditUsage}
              >
                <span className="truncate">{row.ingredient.name}</span>
                <span className="shrink-0 text-sky-700">
                  · {row.ingredient.unit}
                </span>
              </Button>
            ))}
          </div>
        </div>
      )}
      {warnings.map((warning) => (
        <p key={warning} className="text-xs leading-relaxed text-amber-700">
          {warning}
        </p>
      ))}
    </div>
  )
}

function UsageIngredientSelect({
  value,
  initialQuery,
  store,
  onChange,
  onQueryChange,
  disabled = false,
  className,
}: {
  value: string
  initialQuery?: string
  store: Store
  onChange: (ingredientId: string) => void
  onQueryChange?: (query: string) => void
  disabled?: boolean
  className?: string
}) {
  const selectedRow = store.inventoryRows.find((row) => row.ingredientId === value)
  const [query, setQuery] = useState(
    selectedRow?.ingredient.name ?? initialQuery ?? ""
  )
  const deferredQuery = useDeferredValue(query)
  const [isOpen, setIsOpen] = useState(false)
  const { inputAnchorRef, dropdownPosition, updateDropdownPosition } =
    useAnchoredDropdownPosition({
      isOpen,
      desktopMinWidth: 320,
      maxHeight: 320,
      minHeight: 160,
    })
  const searchTerm = normalizeSearch(deferredQuery)
  const searchableInventoryRows = useMemo(
    () =>
      store.inventoryRows.map((row) => ({
        row,
        name: normalizeSearch(row.ingredient.name),
        fields: [
          row.ingredient.name,
          row.ingredient.category,
          row.ingredient.supplier,
          row.ingredient.unit,
        ].map(normalizeSearch),
      })),
    [store.inventoryRows]
  )
  const matchingRows = useMemo(
    () => searchableInventoryRows
    .filter((entry) => {
      if (!searchTerm) {
        return true
      }

      return entry.fields.some((item) => item.includes(searchTerm))
    })
    .sort((left, right) => {
      const leftStarts = left.name.startsWith(searchTerm) ? 0 : 1
      const rightStarts = right.name.startsWith(searchTerm) ? 0 : 1

      if (leftStarts !== rightStarts) {
        return leftStarts - rightStarts
      }

      return left.row.ingredient.name.localeCompare(right.row.ingredient.name, "th")
    })
    .map((entry) => entry.row),
    [searchTerm, searchableInventoryRows]
  )
  const filteredRows = searchTerm ? matchingRows.slice(0, 50) : matchingRows.slice(0, 12)

  function handleSelectIngredient(ingredientId: string) {
    const row = store.inventoryRows.find((item) => item.ingredientId === ingredientId)

    if (!row) {
      return
    }

    onChange(row.ingredientId)
    setQuery(row.ingredient.name)
    setIsOpen(false)
  }

  return (
    <div className={cn("relative min-w-72", className)}>
      <div ref={inputAnchorRef} className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="search"
          name="usage-ingredient-search"
          className="h-9 pl-9 text-base sm:h-10 sm:text-sm"
          value={query}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="none"
          spellCheck={false}
          data-lpignore="true"
          data-1p-ignore="true"
          onFocus={() => {
            updateDropdownPosition()
            setIsOpen(true)
          }}
          onBlur={() => {
            window.setTimeout(() => setIsOpen(false), 120)
          }}
          onChange={(event) => {
            const nextQuery = event.target.value
            setQuery(nextQuery)
            onQueryChange?.(nextQuery)
            setIsOpen(true)
          }}
          placeholder="พิมพ์ค้นชื่อวัตถุดิบ"
          disabled={disabled}
        />
      </div>

      {isOpen && dropdownPosition && typeof document !== "undefined" && createPortal(
        <div
          className="fixed z-50 overflow-auto rounded-lg border border-border bg-popover p-1 text-sm text-popover-foreground shadow-lg"
          style={{
            left: dropdownPosition.left,
            top: dropdownPosition.top,
            width: dropdownPosition.width,
            maxHeight: dropdownPosition.maxHeight,
          }}
        >
          {filteredRows.map((row) => (
            <button
              key={row.ingredientId}
              type="button"
              className={cn(
                "flex min-h-12 w-full items-center justify-between gap-3 rounded-md px-3 py-2 text-left text-sm hover:bg-muted",
                row.ingredientId === value && "bg-muted"
              )}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => handleSelectIngredient(row.ingredientId)}
            >
              <span className="min-w-0">
                <span className="block truncate font-medium">
                  {row.ingredient.name}
                </span>
                <span className="block truncate text-xs text-muted-foreground">
                  {row.ingredient.category} · {row.ingredient.supplier}
                </span>
              </span>
              <Badge variant="secondary" className="h-6 shrink-0">
                {formatNumber(row.onHand)} {row.ingredient.unit}
              </Badge>
            </button>
          ))}
          {filteredRows.length === 0 && (
            <div className="px-3 py-4 text-sm text-muted-foreground">
              ไม่พบวัตถุดิบที่ตรงกับคำค้น
            </div>
          )}
        </div>,
        document.body
      )}
    </div>
  )
}

const newIngredientCategory = "วัตถุดิบใหม่"

const stockSortOptions = [
  { id: "default", label: "ลำดับเดิม", read: null },
  { id: "quantity", label: "คงเหลือ", read: (row: InventoryRow) => row.onHand },
  { id: "price", label: "ราคาล่าสุด/หน่วย", read: (row: InventoryRow) => row.ingredient.defaultPrice },
  { id: "cost", label: "ต้นทุน/หน่วย", read: (row: InventoryRow) => row.costPerUnit },
]

function StockTableFrame({ children }: { children: ReactNode }) {
  const frame = useRef<HTMLDivElement>(null)
  const [pinned, setPinned] = useState(0)
  const [wide, setWide] = useState(false)
  const active = wide ? pinned : Math.min(pinned, 1)

  useLayoutEffect(() => {
    const root = frame.current
    if (!root) return
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        if (entry.target === root) {
          setWide(entry.contentRect.width >= 680)
        } else if (entry.contentRect.width > 0) {
          entry.target.closest("table")?.style.setProperty(
            "--name-width", entry.target.getBoundingClientRect().width + "px"
          )
        }
      }
    })
    observer.observe(root)
    root.querySelectorAll("thead th:first-child").forEach((cell) => observer.observe(cell))
    return () => observer.disconnect()
  }, [])

  return (
    <div ref={frame} className="stock-grid" data-pinned={active}>
      <div className="mb-2 flex flex-wrap items-center gap-2 text-sm" role="group" aria-label="ตรึงคอลัมน์ด้านซ้าย">
        <span className="inline-flex items-center gap-1.5 text-muted-foreground">
          <Pin className="size-4" aria-hidden="true" />
          ตรึงซ้าย
        </span>
        {["ไม่ตรึง", "วัตถุดิบ", "วัตถุดิบ + คงเหลือ"].slice(0, wide ? 3 : 2).map((label, count) => (
          <button
            key={label}
            type="button"
            className="h-10 rounded-lg border px-3 text-muted-foreground hover:bg-muted aria-pressed:border-sky-300 aria-pressed:bg-sky-50 aria-pressed:text-sky-800"
            aria-pressed={active === count}
            onClick={() => setPinned(count)}
          >
            {label}
          </button>
        ))}
      </div>
      {children}
    </div>
  )
}

function ClearStockDialog({ store }: { store: Store }) {
  const [open, setOpen] = useState(false)
  const [branchId, setBranchId] = useState("")
  const [preview, setPreview] = useState<StockClearPreview | null>(null)
  const [acknowledged, setAcknowledged] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const schools = store.accessibleBranches.filter((branch) => branch.isActive)
  const selected = schools.find((branch) => branch.id === branchId)

  function changeOpen(next: boolean) {
    if (busy) return
    setOpen(next)
    setBranchId("")
    setPreview(null)
    setError("")
  }

  async function proceed() {
    if (!selected || busy) return
    setBusy(true)
    setError("")
    try {
      if (!preview) {
        const data = await apiPreviewStockClear(selected.id)
        if (data.branchId !== selected.id) throw new Error("โรงเรียนไม่ตรงกัน กรุณาเลือกใหม่")
        setAcknowledged(false)
        setPreview(data)
        return
      }
      if (!acknowledged || !preview.count || preview.branchId !== selected.id) return
      const result = await store.clearBranchStock(preview.branchId, preview.revision)
      showAppToast({
        id: "stock-clear",
        type: "success",
        title: "ล้างสต็อกแล้ว",
        description: `${preview.name} (${preview.code}) · ปรับยอดคงเหลือเป็น 0 จำนวน ${result.count} รายการ`,
      })
      setOpen(false)
    } catch (reason) {
      setPreview(null)
      setError(reason instanceof Error ? reason.message : "กรุณาตรวจสอบยอดอีกครั้ง")
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <Button
        variant="outline"
        className="h-11 border-red-200 text-red-700 hover:bg-red-50 max-sm:shrink-0 max-sm:gap-1.5 max-sm:rounded-xl max-sm:px-3"
        onClick={() => changeOpen(true)}
      >
        <RotateCcw /> ล้างสต็อก
      </Button>
      <Dialog open={open} onOpenChange={changeOpen}>
        <DialogContent showCloseButton={!busy}>
          <DialogHeader>
            <DialogTitle>{preview ? "ยืนยันการล้างสต็อก" : "เลือกโรงเรียนที่จะล้างสต็อก"}</DialogTitle>
            <DialogDescription>ล้างได้ครั้งละหนึ่งโรงเรียน โดยคงรายการวัตถุดิบ ราคาล่าสุด ต้นทุน และข้อมูลโรงเรียนอื่นไว้</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 px-4">
            {preview ? (
              <div role="status" className="rounded-lg border p-4">
                <p className="break-words text-lg font-semibold">{preview.name} ({preview.code})</p>
                <p>{preview.count ? `จะปรับยอดคงเหลือเป็น 0 ทั้งหมด ${preview.count} รายการ` : "ยอดคงเหลือทุกรายการเป็น 0 อยู่แล้ว"}</p>
              </div>
            ) : (
              <label className="block space-y-2 font-medium">
                <span>โรงเรียน</span>
                <select
                  className="h-12 w-full rounded-lg border bg-background px-3 text-base"
                  value={branchId}
                  disabled={busy}
                  onChange={(event) => { setBranchId(event.target.value); setError("") }}
                >
                  <option value="">เลือกโรงเรียน</option>
                  {schools.map((branch) => (
                    <option key={branch.id} value={branch.id}>{branch.name} ({branch.code})</option>
                  ))}
                </select>
              </label>
            )}
            {preview?.count !== 0 && (
              <div className="flex gap-3 rounded-lg border border-red-200 bg-red-50 p-4 leading-6 text-red-900">
                <AlertTriangle className="mt-1 size-5 shrink-0" />
                <p><strong>ล้างแล้วไม่สามารถกดย้อนกลับได้</strong><br />
                  ทุกยอดรวมถึงยอดติดลบจะเป็น 0 แม้รายการที่ตัวกรองซ่อนไว้ โปรดตรวจชื่อโรงเรียนก่อนยืนยัน
                </p>
              </div>
            )}
            {preview && preview.count > 0 && (
              <label className="flex items-start gap-2 break-words font-medium">
                <input type="checkbox" className="size-5 shrink-0" disabled={busy} checked={acknowledged}
                  onChange={(event) => setAcknowledged(event.target.checked)} />
                ฉันตรวจสอบแล้วว่าต้องการล้างสต็อกของ {preview.name} ({preview.code})
              </label>
            )}
            {error && <p role="alert" className="text-red-700">{error}</p>}
          </div>
          <DialogFooter>
            <Button variant="outline" disabled={busy} onClick={() => changeOpen(false)}>ยกเลิก</Button>
            {preview && <Button variant="ghost" disabled={busy} onClick={() => setPreview(null)}>เปลี่ยนโรงเรียน</Button>}
            {preview?.count !== 0 && (
              <Button variant={preview ? "destructive" : "default"} disabled={!selected || busy || (!!preview && !acknowledged)} onClick={proceed}>
                {busy && <LoaderCircle className="animate-spin" />}
                {preview ? "ยืนยันล้างสต็อก" : "ตรวจสอบรายการ"}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

function StockView({ store }: { store: Store }) {
  const [editingIngredientId, setEditingIngredientId] = useState<string | null>(
    null
  )
  const [deletingIngredientId, setDeletingIngredientId] = useState<
    string | null
  >(null)
  const [stockDeleteError, setStockDeleteError] = useState("")
  const [stockSearch, setStockSearch] = useState("")
  const [stockCategory, setStockCategory] = useState("all")
  const [stockFilter, setStockFilter] = useState("in-stock")
  const [stockSort, setStockSort] = useState(stockSortOptions[0])
  const [descending, setDescending] = useState(true)
  const [stockFilterModalOpen, setStockFilterModalOpen] = useState(false)
  const [stockViewMode, setStockViewMode] = useState<"mobile" | "table">(
    "table"
  )
  const editingItem = store.inventoryRows.find(
    (item) => item.ingredientId === editingIngredientId
  )
  const deletingItem = store.inventoryRows.find(
    (item) => item.ingredientId === deletingIngredientId
  )
  const stockCategoryOptions = Array.from(
    new Set(store.inventoryRows.map((item) => item.ingredient.category))
  ).sort((left, right) => {
    if (left === newIngredientCategory) {
      return -1
    }

    if (right === newIngredientCategory) {
      return 1
    }

    return left.localeCompare(right, "th")
  })
  const visibleInventoryRows = store.inventoryRows
    .filter((item) => {
      const searchTerm = normalizeSearch(stockSearch)
      const matchesSearch =
        !searchTerm ||
        [
          item.ingredient.name,
          item.ingredient.category,
          item.ingredient.supplier,
          item.ingredient.unit,
        ]
          .map(normalizeSearch)
          .some((value) => value.includes(searchTerm))
      const matchesCategory =
        stockCategory === "all" || item.ingredient.category === stockCategory
      const matchesStatus =
        stockFilter === "all" ||
        (stockFilter === "new" &&
          item.ingredient.category === newIngredientCategory) ||
        (stockFilter === "in-stock" && item.onHand > 0) ||
        (stockFilter === "zero-cost" && item.costPerUnit === 0) ||
        item.status === stockFilter

      return matchesSearch && matchesCategory && matchesStatus
    })
    .sort((left, right) => {
      if (stockSort.read) {
        const difference = stockSort.read(right) - stockSort.read(left)
        return (descending ? difference : -difference) ||
          left.ingredient.name.localeCompare(right.ingredient.name, "th")
      }

      const leftIsNew = left.ingredient.category === newIngredientCategory
      const rightIsNew = right.ingredient.category === newIngredientCategory

      if (leftIsNew !== rightIsNew) {
        return leftIsNew ? -1 : 1
      }

      if (left.suggestedPurchaseQuantity !== right.suggestedPurchaseQuantity) {
        return right.suggestedPurchaseQuantity - left.suggestedPurchaseQuantity
      }

      if (left.incoming !== right.incoming) {
        return right.incoming - left.incoming
      }

      return left.ingredient.name.localeCompare(right.ingredient.name, "th")
    })
  const newIngredientCount = store.inventoryRows.filter(
    (item) => item.ingredient.category === newIngredientCategory
  ).length
  const incomingCount = store.inventoryRows.filter((item) => item.incoming > 0)
    .length
  const inStockCount = store.inventoryRows.filter((item) => item.onHand > 0).length
  const zeroCostCount = store.inventoryRows.filter(
    (item) => item.costPerUnit === 0
  ).length
  const totalStockValue = useMemo(
    () => totalStockSatang(store.inventoryRows) / 100,
    [store.inventoryRows]
  )
  const hasStockFilters =
    Boolean(stockSearch.trim()) || stockCategory !== "all" || stockFilter !== "all"
  const stockFilterOptions = [
    { id: "all", label: "ทั้งหมด" },
    { id: "new", label: `วัตถุดิบใหม่ ${newIngredientCount}` },
    { id: "low", label: `ต้องดูแล ${store.lowStockItems.length}` },
    { id: "in-stock", label: `มีคงเหลือ ${inStockCount}` },
    { id: "zero-cost", label: `ต้นทุน/หน่วยเป็น 0 (${zeroCostCount})` },
  ]

  function clearStockFilters() {
    setStockSearch("")
    setStockCategory("all")
    setStockFilter("all")
  }

  function stockFilterButtonClass(isActive: boolean) {
    return cn(
      "h-10 rounded-lg border px-3 text-sm font-medium transition",
      isActive
        ? "border-sky-300 bg-sky-50 text-sky-800"
        : "border-border bg-background text-muted-foreground hover:bg-muted"
    )
  }

  function renderStockFilterControls({ modal = false }: { modal?: boolean } = {}) {
    return (
      <>
        <div
          className={cn(
            "grid gap-3",
            modal ? "grid-cols-1" : "lg:grid-cols-[1fr_15rem_auto] lg:items-end"
          )}
        >
          <div>
            <Label className="mb-2 block">ค้นหาวัตถุดิบ</Label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                className="h-11 pl-9"
                value={stockSearch}
                placeholder="ค้นหาชื่อ หมวดหมู่ หน่วย หรือซัพพลายเออร์"
                onChange={(event) => setStockSearch(event.target.value)}
              />
            </div>
          </div>
          <div>
            <Label className="mb-2 block">หมวดหมู่</Label>
            <Select
              value={stockCategory}
              onValueChange={(value) => setStockCategory(value ?? "all")}
            >
              <SelectTrigger className="h-11 w-full">
                <SelectValue>
                  {(value) => (value === "all" ? "ทุกหมวดหมู่" : value)}
                </SelectValue>
              </SelectTrigger>
              <SelectContent align="start">
                <SelectItem value="all" label="ทุกหมวดหมู่">
                  ทุกหมวดหมู่
                </SelectItem>
                {stockCategoryOptions.map((category) => (
                  <SelectItem key={category} value={category} label={category}>
                    {category}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Button
            variant="outline"
            className="h-11"
            onClick={clearStockFilters}
            disabled={!hasStockFilters}
          >
            ล้างตัวกรอง
          </Button>
        </div>

        <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
          {stockFilterOptions.map((option) => (
            <button
              key={option.id}
              type="button"
              className={cn(
                stockFilterButtonClass(stockFilter === option.id),
                "shrink-0"
              )}
              onClick={() => setStockFilter(option.id)}
            >
              {option.label}
            </button>
          ))}
        </div>
        <p className="mt-3 text-sm text-muted-foreground">
          แสดง {visibleInventoryRows.length} จาก {store.inventoryRows.length} รายการ
          {!stockSort.read && " · วัตถุดิบใหม่ถูกเรียงไว้บนสุด"}
        </p>
        {modal && (
          <Button className="mt-4 h-11 w-full" onClick={() => setStockFilterModalOpen(false)}>
            ดูผลลัพธ์
          </Button>
        )}
      </>
    )
  }

  function startStockEdit(item: InventoryRow) {
    if (!store.canEditInventory) {
      return
    }

    setEditingIngredientId(item.ingredientId)
  }

  function cancelStockEdit() {
    setEditingIngredientId(null)
  }

  function startStockDelete(item: InventoryRow) {
    if (!store.canManageIngredientCatalog) {
      return
    }

    setDeletingIngredientId(item.ingredientId)
    setStockDeleteError("")
  }

  function cancelStockDelete() {
    setDeletingIngredientId(null)
    setStockDeleteError("")
  }

  async function saveStockEdit(draft: StockEditDraft) {
    if (!editingIngredientId || store.isInventorySaving) {
      return
    }

    const result = await store.updateInventoryItem({
      ingredientId: editingIngredientId,
      ...draft,
    })

    if (!result.ok) {
      showAppToast({
        id: "stock-edit",
        type: "error",
        title: "บันทึกข้อมูลคลังไม่สำเร็จ",
        description: result.error ?? "ไม่สามารถบันทึกข้อมูลคลังวัตถุดิบได้",
      })
      return
    }

    showAppToast({
      id: "stock-edit",
      type: "success",
      title: "อัปเดตข้อมูลคลังแล้ว",
      description: editingItem?.ingredient.name,
    })
    setEditingIngredientId(null)
  }

  async function confirmStockDelete() {
    if (
      !deletingIngredientId ||
      !deletingItem ||
      store.isInventoryDeleting
    ) {
      return
    }

    if (deletingItem.incoming > 0) {
      setStockDeleteError(
        "ลบไม่ได้เพราะวัตถุดิบนี้ยังอยู่ในรายการรับเข้าหรือบิลฉบับร่าง กรุณานำออกจากรายการดังกล่าวก่อน"
      )
      return
    }

    const result = await store.deleteInventoryItem(deletingIngredientId)

    if (!result.ok) {
      setStockDeleteError(
        result.error ?? "ไม่สามารถลบวัตถุดิบออกจากคลังได้"
      )
      return
    }

    setDeletingIngredientId(null)
    setStockDeleteError("")
    showAppToast({
      id: "stock-delete",
      type: "success",
      title: "ปิดใช้งานวัตถุดิบแล้ว",
      description: deletingItem.ingredient.name,
    })
  }

  return (
    <div className="space-y-5">
      <div className="flex gap-2 sm:flex-wrap sm:justify-end">
        {store.currentMember?.role === "owner" && <ClearStockDialog store={store} />}
        <a
          href="https://docs.google.com/spreadsheets/d/1Komsh-pPE98nHwk6zigcwFMhZpRTZLPWoTapnZAtCPw/edit?usp=sharing"
          target="_blank"
          rel="noopener noreferrer"
          className={cn(
            buttonVariants({ variant: "outline" }),
            "h-11 gap-2 px-4 max-sm:flex-1 max-sm:rounded-xl max-sm:border-emerald-200 max-sm:bg-emerald-50 max-sm:px-2 max-sm:text-emerald-800"
          )}
          aria-label="เปิด Google Sheet คลังวัตถุดิบในแท็บใหม่"
        >
          <Table2 className="size-4" />
          <span><span className="max-sm:hidden">เปิด </span>Google Sheet</span>
          <ExternalLink className="size-4 max-[360px]:hidden" />
        </a>
      </div>
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <MetricCard
          label="วัตถุดิบทั้งหมด"
          value={`${store.inventoryRows.length} รายการ`}
          helper="ฐานข้อมูลวัตถุดิบหลัก"
          icon={Database}
          tone="border-sky-200 bg-sky-50 text-sky-800"
        />
        <MetricCard
          label="มูลค่าคงเหลือทั้งหมด"
          value={formatCurrency(totalStockValue)}
          helper="รวมทุกรายการจากต้นทุน/หน่วย (โรงเรียนนี้) × สต็อกคงเหลือ"
          icon={CircleDollarSign}
          tone="border-violet-200 bg-violet-50 text-violet-800"
          valueClassName="break-words text-lg tabular-nums sm:text-2xl"
        />
        <MetricCard
          label="กำลังรับเข้า"
          value={`${incomingCount} รายการ`}
          helper="จากฉบับร่างหน้าบันทึกของมาเพิ่ม"
          icon={Package}
          tone="border-emerald-200 bg-emerald-50 text-emerald-800"
        />
      </section>

      {store.isInventoryLoading && (
        <div className="flex min-h-14 items-center gap-3 rounded-lg border border-sky-200 bg-sky-50 px-4 text-sm text-sky-900">
          <LoaderCircle className="size-4 animate-spin" />
          กำลังโหลดข้อมูลคลังวัตถุดิบจาก API
        </div>
      )}

      {store.inventoryError && !editingIngredientId && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {store.inventoryError}
        </div>
      )}

      <section className="lg:hidden">
        <Button
          variant="outline"
          className="h-11 w-full justify-between px-4"
          onClick={() => setStockFilterModalOpen(true)}
        >
          <span className="inline-flex items-center gap-2">
            <Search className="size-4" />
            ค้นหาวัตถุดิบ
          </span>
          <Badge variant={hasStockFilters ? "default" : "secondary"} className="h-6">
            {visibleInventoryRows.length}
          </Badge>
        </Button>
        <Dialog
          open={stockFilterModalOpen}
          onOpenChange={setStockFilterModalOpen}
        >
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>ค้นหาวัตถุดิบ</DialogTitle>
              <DialogDescription>
                ค้นหาและกรองรายการวัตถุดิบในคลัง
              </DialogDescription>
            </DialogHeader>
            <div className="px-4 pb-4">
              {renderStockFilterControls({ modal: true })}
            </div>
          </DialogContent>
        </Dialog>
      </section>

      <section className="hidden rounded-lg border border-border bg-background p-4 lg:block">
        {renderStockFilterControls()}
      </section>

      {visibleInventoryRows.length === 0 && (
        <div className="rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground">
          ไม่พบวัตถุดิบที่ตรงกับเงื่อนไขการค้นหา
        </div>
      )}

      {visibleInventoryRows.length > 0 && (
        <Tabs
          value={stockViewMode}
          onValueChange={(value) => {
            if (value === "mobile" || value === "table") {
              setStockViewMode(value)
            }
          }}
          className="gap-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
              <span className="text-sm text-muted-foreground">เรียงตาม</span>
              <Select
                value={stockSort.id}
                onValueChange={(id) => {
                  setStockSort(stockSortOptions.find((option) => option.id === id) ?? stockSortOptions[0])
                  setDescending(true)
                }}
              >
                <SelectTrigger aria-label="เรียงตาม" className="h-11 flex-1 sm:w-44 sm:flex-none">
                  <SelectValue>{stockSort.label}</SelectValue>
                </SelectTrigger>
                <SelectContent align="start">
                  {stockSortOptions.map(({ id, label }) => (
                    <SelectItem key={id} value={id} label={label}>{label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {stockSort.read && (
                <Button
                  variant="outline"
                  className="h-11 gap-2 px-3"
                  onClick={() => setDescending((current) => !current)}
                  aria-label={descending ? "เปลี่ยนเป็นน้อยไปมาก" : "เปลี่ยนเป็นมากไปน้อย"}
                >
                  {descending ? <ArrowDownWideNarrow /> : <ArrowUpNarrowWide />}
                  {descending ? "มากไปน้อย" : "น้อยไปมาก"}
                </Button>
              )}
            </div>
            <TabsList
              className="h-[52px] w-full p-1 sm:ml-auto sm:w-fit"
              aria-label="รูปแบบการแสดงคลังวัตถุดิบ"
            >
              <TabsTrigger value="mobile" className="h-11 px-4 sm:min-w-36">
                <List className="size-4" />
                แสดงรายการ
              </TabsTrigger>
              <TabsTrigger value="table" className="h-11 px-4 sm:min-w-36">
                <Table2 className="size-4" />
                แสดงตาราง
              </TabsTrigger>
            </TabsList>
          </div>

          <TabsContent value="mobile">
            <section
              className="overflow-hidden rounded-lg border border-border bg-background"
              aria-label="รายการวัตถุดิบ"
            >
              <div className="divide-y divide-border">
                {visibleInventoryRows.map((item) => (
                  <article
                    key={item.ingredientId}
                    className={cn(
                      "p-4 transition-colors",
                      editingIngredientId === item.ingredientId && "bg-muted/60"
                    )}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="break-words font-semibold leading-6">
                            {item.ingredient.name}
                          </h3>
                          <Badge
                            variant="outline"
                            className={cn(
                              "h-5 max-w-32 px-1.5 text-[10px]",
                              item.ingredient.category === newIngredientCategory
                                ? "border-amber-200 bg-amber-50 text-amber-800"
                                : "border-border bg-muted/50 text-muted-foreground"
                            )}
                          >
                            <span className="truncate">
                              {item.ingredient.category}
                            </span>
                          </Badge>
                        </div>
                        <p className="mt-1 truncate text-xs text-muted-foreground">
                          {item.ingredient.supplier || "ไม่ระบุซัพพลายเออร์"}
                        </p>
                      </div>
                      <div className="flex shrink-0 gap-2">
                        <Button
                          variant="outline"
                          size="icon-lg"
                          className="size-11"
                          onClick={() => startStockEdit(item)}
                          disabled={!store.canEditInventory}
                        >
                          <Pencil className="size-4" />
                          <span className="sr-only">
                            แก้ไข {item.ingredient.name}
                          </span>
                        </Button>
                        {store.canManageIngredientCatalog && (
                          <Button
                            variant="outline"
                            size="icon-lg"
                            className="size-11 border-red-200 text-red-700 hover:bg-red-50 hover:text-red-800"
                            onClick={() => startStockDelete(item)}
                            title={`ปิดใช้งาน ${item.ingredient.name} ทุกโรงเรียน`}
                          >
                            <Trash2 className="size-4" />
                            <span className="sr-only">
                              ปิดใช้งาน {item.ingredient.name} ทุกโรงเรียน
                            </span>
                          </Button>
                        )}
                      </div>
                    </div>

                    <div className="mt-4 flex items-end justify-between gap-3">
                      <div>
                        <p className="text-xs text-muted-foreground">คงเหลือ</p>
                        <p className="mt-0.5 text-sm font-semibold tabular-nums">
                          {formatNumber(item.onHand)} {item.ingredient.unit}
                        </p>
                      </div>
                      <Badge
                        variant="outline"
                        className={cn("h-6 shrink-0", statusClassName(item.status))}
                      >
                        {statusLabel(item.status)}
                      </Badge>
                    </div>

                    <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-border pt-3 text-sm">
                      <div className="col-span-2">
                        <dt className="mb-1 text-xs text-muted-foreground">นับได้จริง</dt>
                        <dd><LastStockCount count={item.lastCount} /></dd>
                      </div>
                      <div className="col-span-2 rounded-lg bg-muted/50 p-3">
                        <dt className="text-xs text-muted-foreground">
                          ราคาล่าสุด/หน่วย
                        </dt>
                        <dd className="mt-0.5 font-semibold tabular-nums">
                          {formatCurrency(item.ingredient.defaultPrice)}
                        </dd>
                        <dd className="mt-1 text-xs leading-5 text-muted-foreground">
                          {formatIngredientPriceAttribution(item.ingredient)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-muted-foreground">
                          อัปเดตสต็อกล่าสุด
                        </dt>
                        <dd className="mt-0.5 font-medium">{item.lastUpdated}</dd>
                      </div>
                      <div>
                        <dt className="text-xs text-muted-foreground">ต้นทุน/หน่วย</dt>
                        <dd className="mt-0.5 font-semibold tabular-nums">
                          {formatCurrency(item.costPerUnit)}
                        </dd>
                      </div>
                    </dl>
                  </article>
                ))}
              </div>
            </section>
          </TabsContent>

          <TabsContent value="table" className="min-w-0">
            <StockTableFrame>
            <section className="overflow-hidden rounded-lg border border-border bg-background xl:hidden">
              <div className="table-scroll" tabIndex={0} role="region" aria-label="ตารางคลังวัตถุดิบ">
                <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="min-w-56">วัตถุดิบ</TableHead>
                <TableHead className="min-w-28 text-right">คงเหลือ</TableHead>
                <TableHead className="min-w-44">นับได้จริง</TableHead>
                {/* Temporarily hidden: reserved quantity column.
                <TableHead className="min-w-28 text-right">จองใช้</TableHead>
                */}
                <TableHead className="min-w-72">
                  ราคาล่าสุด/หน่วย
                </TableHead>
                <TableHead className="min-w-28 text-right">ต้นทุน/หน่วย</TableHead>
                <TableHead className="min-w-32">สถานะ</TableHead>
                <TableHead className="w-32 text-right">จัดการ</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visibleInventoryRows.map((item) => (
                <TableRow
                  key={item.ingredientId}
                  className={cn(
                    editingIngredientId === item.ingredientId && "bg-muted/60"
                  )}
                >
                  <TableCell>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="font-medium">{item.ingredient.name}</span>
                      <Badge
                        variant="outline"
                        className={cn(
                          "h-5 max-w-28 px-1.5 text-[10px]",
                          item.ingredient.category === newIngredientCategory
                            ? "border-amber-200 bg-amber-50 text-amber-800"
                            : "border-border bg-muted/50 text-muted-foreground"
                        )}
                      >
                        <span className="truncate">{item.ingredient.category}</span>
                      </Badge>
                    </div>
                    <div className="mt-0.5 text-xs text-muted-foreground">
                      {item.ingredient.supplier || "ไม่ระบุซัพพลายเออร์"}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      อัปเดต {item.lastUpdated}
                    </div>
                  </TableCell>
                  <TableCell className="text-right">
                    {formatNumber(item.onHand)} {item.ingredient.unit}
                  </TableCell>
                <TableCell><LastStockCount count={item.lastCount} /></TableCell>
                  {/* Temporarily hidden: reserved quantity column.
                  <TableCell className="text-right">
                    {formatNumber(item.reserved)} {item.ingredient.unit}
                  </TableCell>
                  */}
                  <TableCell className="max-w-72 whitespace-normal break-words">
                    <div className="font-semibold tabular-nums">
                      {formatCurrency(item.ingredient.defaultPrice)}
                    </div>
                    <div className="mt-0.5 text-xs leading-5 text-muted-foreground">
                      {formatIngredientPriceAttribution(item.ingredient)}
                    </div>
                  </TableCell>
                  <TableCell className="text-right font-semibold tabular-nums">
                    {formatCurrency(item.costPerUnit)}
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant="outline"
                      className={cn("h-6", statusClassName(item.status))}
                    >
                      {statusLabel(item.status)}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-2">
                      <Button
                        variant="outline"
                        size="icon-lg"
                        className="size-11"
                        onClick={() => startStockEdit(item)}
                        disabled={!store.canEditInventory}
                      >
                        <Pencil className="size-4" />
                        <span className="sr-only">
                          แก้ไข {item.ingredient.name}
                        </span>
                      </Button>
                      {store.canManageIngredientCatalog && (
                        <Button
                          variant="outline"
                          size="icon-lg"
                          className="size-11 border-red-200 text-red-700 hover:bg-red-50 hover:text-red-800"
                          onClick={() => startStockDelete(item)}
                          title={`ปิดใช้งาน ${item.ingredient.name} ทุกโรงเรียน`}
                        >
                          <Trash2 className="size-4" />
                          <span className="sr-only">
                            ปิดใช้งาน {item.ingredient.name} ทุกโรงเรียน
                          </span>
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
                </Table>
              </div>
            </section>

            <section
              className="table-scroll hidden rounded-lg border border-border bg-background xl:block"
              tabIndex={0}
              role="region"
              aria-label="ตารางคลังวัตถุดิบ เลื่อนแนวนอนเพื่อดูทุกคอลัมน์"
            >
              <Table className="min-w-[68rem]">
          <TableHeader>
            <TableRow>
              <TableHead>วัตถุดิบ</TableHead>
              <TableHead className="text-right">คงเหลือ</TableHead>
              <TableHead>นับได้จริง</TableHead>
              {/* Temporarily hidden: reserved quantity column.
              <TableHead className="text-right">จองใช้</TableHead>
              */}
              <TableHead>ราคาล่าสุด/หน่วย</TableHead>
              <TableHead className="text-right">ต้นทุน/หน่วย</TableHead>
              <TableHead>สถานะ</TableHead>
              <TableHead>อัปเดตสต็อกล่าสุด</TableHead>
              <TableHead className="w-32 text-right">จัดการ</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {visibleInventoryRows.map((item) => (
              <TableRow
                key={item.ingredientId}
                className={cn(
                  editingIngredientId === item.ingredientId && "bg-muted/60"
                )}
              >
                <TableCell>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="font-semibold">{item.ingredient.name}</span>
                    <Badge
                      variant="outline"
                      className={cn(
                        "h-5 max-w-28 px-1.5 text-[10px]",
                        item.ingredient.category === newIngredientCategory
                          ? "border-amber-200 bg-amber-50 text-amber-800"
                          : "border-border bg-muted/50 text-muted-foreground"
                      )}
                    >
                      <span className="truncate">{item.ingredient.category}</span>
                    </Badge>
                  </div>
                  <div className="mt-0.5 text-xs font-normal text-muted-foreground">
                    {item.ingredient.supplier || "ไม่ระบุซัพพลายเออร์"}
                  </div>
                </TableCell>
                <TableCell className="text-right">
                  {formatNumber(item.onHand)} {item.ingredient.unit}
                </TableCell>
                <TableCell><LastStockCount count={item.lastCount} /></TableCell>
                {/* Temporarily hidden: reserved quantity column.
                <TableCell className="text-right">
                  {formatNumber(item.reserved)} {item.ingredient.unit}
                </TableCell>
                */}
                <TableCell className="w-64 max-w-64 whitespace-normal break-words">
                  <div className="font-semibold tabular-nums">
                    {formatCurrency(item.ingredient.defaultPrice)}
                  </div>
                  <div className="mt-0.5 text-xs leading-5 text-muted-foreground">
                    {formatIngredientPriceAttribution(item.ingredient)}
                  </div>
                </TableCell>
                <TableCell className="text-right font-semibold tabular-nums">
                  {formatCurrency(item.costPerUnit)}
                </TableCell>
                <TableCell>
                  <Badge
                    variant="outline"
                    className={cn("h-6", statusClassName(item.status))}
                  >
                    {statusLabel(item.status)}
                  </Badge>
                </TableCell>
                <TableCell>{item.lastUpdated}</TableCell>
                <TableCell className="text-right">
                  <div className="flex justify-end gap-2">
                    <Button
                      variant="outline"
                      size="icon-lg"
                      className="size-11"
                      onClick={() => startStockEdit(item)}
                      disabled={!store.canEditInventory}
                    >
                      <Pencil className="size-4" />
                      <span className="sr-only">
                        แก้ไข {item.ingredient.name}
                      </span>
                    </Button>
                    {store.canManageIngredientCatalog && (
                      <Button
                        variant="outline"
                        size="icon-lg"
                        className="size-11 border-red-200 text-red-700 hover:bg-red-50 hover:text-red-800"
                        onClick={() => startStockDelete(item)}
                        title={`ปิดใช้งาน ${item.ingredient.name} ทุกโรงเรียน`}
                      >
                        <Trash2 className="size-4" />
                        <span className="sr-only">
                          ปิดใช้งาน {item.ingredient.name} ทุกโรงเรียน
                        </span>
                      </Button>
                    )}
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
              </Table>
            </section>
            </StockTableFrame>
          </TabsContent>
        </Tabs>
      )}

      <StockEditDialog
        key={editingIngredientId ?? "closed-stock-editor"}
        open={Boolean(editingIngredientId)}
        item={editingItem}
        isSaving={store.isInventorySaving}
        canManageCatalog={store.canManageIngredientCatalog}
        onCancel={cancelStockEdit}
        onSave={saveStockEdit}
      />
      <PermanentDeleteDialog
        open={Boolean(deletingIngredientId)}
        title="ปิดใช้งานวัตถุดิบทุกโรงเรียน"
        itemName={deletingItem?.ingredient.name ?? "รายการวัตถุดิบ"}
        description="รายการนี้จะถูกซ่อนจากทุกโรงเรียน แต่ประวัติเดิมจะยังคงอยู่"
        consequence="ระบบจะไม่อนุญาตให้ปิดใช้งาน หากโรงเรียนใดยังมียอดคงเหลือ ยอดจอง บิลรับเข้าฉบับร่าง หรือสูตรอาหารที่เปิดใช้งานอ้างอิงวัตถุดิบนี้"
        confirmLabel="ปิดใช้งานทุกโรงเรียน"
        error={stockDeleteError}
        isDeleting={store.isInventoryDeleting}
        onOpenChange={(open) => {
          if (!open) {
            cancelStockDelete()
          }
        }}
        onConfirm={() => void confirmStockDelete()}
      />
    </div>
  )
}

type StockEditDraft = {
  name: string
  category: string
  unit: string
  defaultPrice: number
  supplier: string
  onHand: number
  reserved: number
  reorderPoint: number
  costPerUnit: number
}

function createStockEditDraft(item?: InventoryRow): StockEditDraft {
  return {
    name: item?.ingredient.name ?? "",
    category: item?.ingredient.category ?? "",
    unit: item?.ingredient.unit ?? "กก.",
    defaultPrice: item?.ingredient.defaultPrice ?? 0,
    supplier: item?.ingredient.supplier ?? "",
    onHand: item?.onHand ?? 0,
    reserved: item?.reserved ?? 0,
    reorderPoint: item?.reorderPoint ?? 0,
    costPerUnit: item?.costPerUnit ?? 0,
  }
}

function StockEditDialog({
  open,
  item,
  isSaving,
  canManageCatalog,
  onCancel,
  onSave,
}: {
  open: boolean
  item?: InventoryRow
  isSaving: boolean
  canManageCatalog: boolean
  onCancel: () => void
  onSave: (draft: StockEditDraft) => void
}) {
  const [draft, setDraft] = useState(() => createStockEditDraft(item))

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen && !isSaving) {
          onCancel()
        }
      }}
    >
      <DialogContent className="max-w-xl">
        <DialogHeader className="border-b">
          <DialogTitle>แก้ไขวัตถุดิบ</DialogTitle>
          <DialogDescription>
            {canManageCatalog
              ? `ข้อมูลทะเบียนและราคากลางจะอัปเดตให้ทุกโรงเรียน ส่วนยอดสต็อกเป็นของโรงเรียนนี้`
              : `แก้ไขยอดสต็อกของ ${item?.ingredient.name ?? "โรงเรียนนี้"} ได้ โดยทะเบียนกลางแก้ได้เฉพาะ Owner`}
          </DialogDescription>
        </DialogHeader>
        <StockEditForm
          draft={draft}
          isSaving={isSaving}
          canManageCatalog={canManageCatalog}
          onChange={setDraft}
          onCancel={onCancel}
          onSave={() => onSave(draft)}
        />
      </DialogContent>
    </Dialog>
  )
}

function StockEditForm({
  draft,
  isSaving,
  canManageCatalog,
  onChange,
  onCancel,
  onSave,
}: {
  draft: StockEditDraft
  isSaving: boolean
  canManageCatalog: boolean
  onChange: (draft: StockEditDraft) => void
  onCancel: () => void
  onSave: () => void
}) {
  function patchDraft(patch: Partial<StockEditDraft>) {
    onChange({ ...draft, ...patch })
  }

  return (
    <form
      className="space-y-4 px-4 pb-4"
      onSubmit={(event) => {
        event.preventDefault()
        onSave()
      }}
    >
      <div
        className={cn(
          "rounded-lg border px-3 py-2 text-sm",
          canManageCatalog
            ? "border-sky-200 bg-sky-50 text-sky-800"
            : "border-border bg-muted/50 text-muted-foreground"
        )}
      >
        {canManageCatalog
          ? "ชื่อ หมวดหมู่ หน่วย ซัพพลายเออร์ และราคาล่าสุดเป็นทะเบียนกลางของทุกโรงเรียน"
          : "ข้อมูลทะเบียนกลางแสดงเพื่ออ้างอิง และแก้ไขได้เฉพาะ Owner"}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <Label className="mb-2 block">ชื่อวัตถุดิบ</Label>
          <Input
            className="h-11"
            value={draft.name}
            disabled={!canManageCatalog}
            onChange={(event) => patchDraft({ name: event.target.value })}
          />
        </div>
        <div>
          <Label className="mb-2 block">หมวดหมู่</Label>
          <Input
            className="h-11"
            value={draft.category}
            disabled={!canManageCatalog}
            onChange={(event) => patchDraft({ category: event.target.value })}
          />
        </div>
        <div>
          <Label className="mb-2 block">หน่วย</Label>
          <Input
            className="h-11"
            value={draft.unit}
            disabled={!canManageCatalog}
            onChange={(event) => patchDraft({ unit: event.target.value })}
          />
        </div>
        <div>
          <Label className="mb-2 block">ซัพพลายเออร์</Label>
          <Input
            className="h-11"
            value={draft.supplier}
            disabled={!canManageCatalog}
            onChange={(event) => patchDraft({ supplier: event.target.value })}
          />
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <FieldNumber
          label="คงเหลือ"
          value={draft.onHand}
          allowNegative
          clearZeroOnFocus
          onChange={(value) => patchDraft({ onHand: value })}
        />
        <FieldNumber
          label="จองใช้จากสูตร"
          value={draft.reserved}
          disabled
          onChange={(value) => patchDraft({ reserved: value })}
        />
        <FieldNumber
          label="จุดสั่งซื้อ"
          value={draft.reorderPoint}
          clearZeroOnFocus
          onChange={(value) => patchDraft({ reorderPoint: value })}
        />
        <FieldNumber
          label="ราคาล่าสุด/หน่วย (ทุกโรงเรียน)"
          value={draft.defaultPrice}
          disabled={!canManageCatalog}
          clearZeroOnFocus
          onChange={(value) => patchDraft({ defaultPrice: value })}
        />
        <FieldNumber
          label="ต้นทุน/หน่วย (โรงเรียนนี้)"
          value={draft.costPerUnit}
          disabled={isSaving}
          clearZeroOnFocus
          onChange={(value) => patchDraft({ costPerUnit: value })}
        />
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        <Button type="submit" className="h-11" disabled={isSaving}>
          {isSaving ? (
            <LoaderCircle className="size-4 animate-spin" />
          ) : (
            <Save className="size-4" />
          )}
          บันทึก
        </Button>
        <Button
          type="button"
          variant="outline"
          className="h-11"
          onClick={onCancel}
          disabled={isSaving}
        >
          <Minus className="size-4" />
          ยกเลิก
        </Button>
      </div>
    </form>
  )
}

function createRecipeDraft(): RecipeFormInput {
  return {
    name: "",
    menuCategory: "",
    yield: 0,
    pricePerServing: 0,
    ingredients: [],
  }
}

function draftFromRecipe(recipe: RecipeImpact): RecipeFormInput {
  return {
    name: recipe.name,
    menuCategory: recipe.menuCategory,
    yield: recipe.yield,
    pricePerServing: recipe.pricePerServing,
    ingredients: recipe.ingredients.map((item) => ({ ...item })),
  }
}

function normalizeRecipeDraft(draft: RecipeFormInput): RecipeFormInput {
  return {
    ...draft,
    name: draft.name.trim(),
    menuCategory: draft.menuCategory.trim() || "เมนูทั่วไป",
    yield: Math.max(draft.yield, 1),
    pricePerServing: Math.max(draft.pricePerServing, 0),
    ingredients: draft.ingredients
      .filter((item) => item.ingredientId && item.quantity > 0)
      .map((item) => ({
        ingredientId: item.ingredientId,
        quantity: item.quantity,
      })),
  }
}

function recipeQuantitySummary(
  recipe: RecipeImpact,
  store: Store,
  divisor = 1
) {
  const quantityByUnit = new Map<string, number>()

  for (const item of recipe.ingredients) {
    const ingredient = store.ingredientById.get(item.ingredientId)
    const unit = ingredient?.unit ?? "หน่วย"
    quantityByUnit.set(
      unit,
      (quantityByUnit.get(unit) ?? 0) + item.quantity / Math.max(divisor, 1)
    )
  }

  const parts = Array.from(quantityByUnit.entries()).map(
    ([unit, quantity]) => `${formatNumber(quantity)} ${unit}`
  )

  if (parts.length <= 2) {
    return parts.join(" + ") || "-"
  }

  return `${parts.slice(0, 2).join(" + ")} +${parts.length - 2}`
}

function unitWeightInKg(unit: string) {
  const normalizedUnit = normalizeSearch(unit).replaceAll(".", "")

  if (
    normalizedUnit === "kg" ||
    normalizedUnit === "kgs" ||
    normalizedUnit === "กก" ||
    normalizedUnit === "กิโล" ||
    normalizedUnit === "กิโลกรัม"
  ) {
    return 1
  }

  if (
    normalizedUnit === "g" ||
    normalizedUnit === "gram" ||
    normalizedUnit === "grams" ||
    normalizedUnit === "กรัม"
  ) {
    return 0.001
  }

  if (normalizedUnit === "ขีด") {
    return 0.1
  }

  return null
}

function formatWeightKg(weightKg: number, suffix = "") {
  if (weightKg <= 0) {
    return "-"
  }

  if (weightKg < 1) {
    return `${formatNumber(weightKg * 1000)} กรัม${suffix}`
  }

  return `${formatNumber(weightKg)} กก.${suffix}`
}

function recipeApproxWeightKg(recipe: RecipeImpact, store: Store) {
  return recipe.ingredients.reduce((total, item) => {
    const ingredient = store.ingredientById.get(item.ingredientId)
    const multiplier = ingredient ? unitWeightInKg(ingredient.unit) : null

    return multiplier ? total + item.quantity * multiplier : total
  }, 0)
}

function recipeCookedWeightSummary(recipe: RecipeImpact, store: Store) {
  const weightKg = recipeApproxWeightKg(recipe, store)

  return weightKg > 0 ? formatWeightKg(weightKg) : recipeQuantitySummary(recipe, store)
}

function recipePerServingSummary(recipe: RecipeImpact, store: Store) {
  const weightKg = recipeApproxWeightKg(recipe, store)

  if (weightKg > 0) {
    return formatWeightKg(weightKg / Math.max(recipe.yield, 1), " / จาน")
  }

  return `${recipe.ingredients.length} รายการ / จาน`
}

function recipeMarginLabel(margin: number) {
  if (Math.abs(margin) < 0.01) {
    return "คุ้มทุน"
  }

  return margin > 0 ? "กำไร" : "ขาดทุน"
}

function RecipesView({ store }: { store: Store }) {
  async function handleUnpinRecipe(recipeId: string) {
    const result = await store.unpinRecipe(recipeId)
    showAppToast({
      id: "recipe-unpin",
      type: result.ok ? "success" : "error",
      title: result.ok ? "ถอนปักหมุดเมนูแล้ว" : "ถอนปักหมุดไม่สำเร็จ",
      description: result.ok
        ? "นำออกจากหน้าทดลองสูตรอาหารแล้ว"
        : (result.error ?? "ไม่สามารถถอนปักหมุดสูตรอาหารได้"),
    })
  }

  return (
    <div className="space-y-5">
      <section className="rounded-lg border border-border bg-background p-3 sm:p-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="mb-1.5 flex items-center gap-2">
              <ChefHat className="size-4 text-rose-600 sm:size-5" />
              <h2 className="text-base font-semibold sm:text-lg">
                สูตรอาหารและผลกระทบสต็อก
              </h2>
            </div>
            <p className="text-xs leading-snug text-muted-foreground sm:text-sm">
              ตรวจความพร้อมของวัตถุดิบก่อนตัดสต็อกตามสูตร
            </p>
          </div>
          <Badge variant="outline" className="h-6 w-fit text-xs sm:h-7">
            {store.pinnedRecipeImpacts.length} สูตรที่ปักหมุด
          </Badge>
        </div>
        {store.isRecipesLoading && (
          <div className="mt-4 flex min-h-12 items-center gap-3 rounded-lg border border-sky-200 bg-sky-50 px-4 text-sm text-sky-900">
            <LoaderCircle className="size-4 animate-spin" />
            กำลังโหลดข้อมูลสูตรอาหารจาก API
          </div>
        )}
        {store.recipeError && !store.isRecipeSaving && (
          <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {store.recipeError}
          </div>
        )}
        {!store.canEditRecipes && (
          <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            บัญชีนี้ดูสูตรอาหารได้ แต่ไม่มีสิทธิ์เพิ่ม ลบ แก้ไข ปักหมุด หรือปรุงรายการอาหาร
          </div>
        )}
      </section>

      <section className="grid gap-2 sm:gap-3 lg:grid-cols-2">
        {store.pinnedRecipeImpacts.map((recipe: RecipeImpact) => (
          <RecipeCard
            key={recipe.id}
            recipe={recipe}
            store={store}
            onUnpin={handleUnpinRecipe}
            isSaving={store.isRecipeSaving}
            canEdit={store.canEditRecipes}
          />
        ))}
        {store.canEditRecipes && <RecipeAddCard />}
      </section>
    </div>
  )
}

function RecipeAddCard() {
  return (
    <Link
      href="/portal/recipes/new"
      className="flex min-h-0 items-center justify-start gap-3 rounded-lg border border-dashed border-sky-300 bg-sky-50/40 px-3 py-3 text-left text-sky-700 transition-colors hover:border-sky-500 hover:bg-sky-50 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 sm:min-h-56 sm:flex-col sm:justify-center sm:px-4 sm:py-6 sm:text-center"
    >
      <span className="flex size-11 shrink-0 items-center justify-center rounded-lg border border-sky-200 bg-background sm:size-20 sm:rounded-full">
        <Plus className="size-5 sm:size-10" />
      </span>
      <span className="min-w-0 space-y-0.5 sm:space-y-2">
        <span className="block font-semibold">เพิ่มสูตรอาหารใหม่</span>
        <span className="block max-w-56 text-sm leading-snug text-sky-700/80">
          สร้างสูตรพร้อมวัตถุดิบและบันทึกไว้ในคลังสูตร
        </span>
      </span>
    </Link>
  )
}

function RecipePinSelection({
  recipes,
  store,
  onPin,
  onDelete,
  isSaving,
}: {
  recipes: RecipeImpact[]
  store: Store
  onPin: (recipeId: string) => void
  onDelete: (recipeId: string) => void
  isSaving: boolean
}) {
  return (
    <section className="rounded-lg border border-border bg-background p-3 sm:p-5">
      <div className="mb-3 flex flex-col gap-2 sm:mb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="mb-1.5 flex items-center gap-2 sm:mb-2">
            <Pin className="size-4 text-rose-600 sm:size-5" />
            <h2 className="text-base font-semibold sm:text-lg">
              ปักหมุดสูตรอาหารที่เคยสร้างไว้
            </h2>
          </div>
          <p className="text-xs leading-snug text-muted-foreground sm:text-sm">
            เลือกสูตรจากคลังสูตรเพื่อเพิ่มเป็นเมนูที่ใช้งานในหน้าทดลองสูตรอาหาร
          </p>
        </div>
        <Badge variant="outline" className="h-6 w-fit text-xs sm:h-7">
          {recipes.length} สูตรในคลัง
        </Badge>
      </div>

      <div className="grid gap-2 sm:gap-3 md:grid-cols-2">
        {recipes.map((recipe) => {
          const pinned = recipe.isPinned

          return (
            <div key={recipe.id} className="rounded-lg border border-border p-3 sm:p-4">
              <div className="mb-3 flex items-start justify-between gap-2 sm:gap-3">
                <div className="min-w-0">
                  <p className="truncate text-xs text-muted-foreground sm:text-sm">
                    {recipe.menuCategory}
                  </p>
                  <h3 className="truncate text-sm font-semibold sm:text-base">{recipe.name}</h3>
                </div>
                <Badge
                  variant="outline"
                  className={cn(
                    "h-6 shrink-0 text-xs",
                    pinned
                      ? "border-rose-200 bg-rose-50 text-rose-700"
                      : "border-sky-200 bg-sky-50 text-sky-700"
                  )}
                >
                  {pinned ? "ปักหมุดแล้ว" : "ยังไม่ปักหมุด"}
                </Badge>
              </div>

              <div className="mb-3 grid grid-cols-2 gap-2 text-sm sm:mb-4 sm:grid-cols-3">
                <SummaryPill label="จำนวน" value={`${recipe.yield} เสิร์ฟ`} />
                <SummaryPill
                  label="ปริมาณทั้งหมด"
                  value={recipeCookedWeightSummary(recipe, store)}
                />
                <SummaryPill
                  label="ปริมาณต่อจาน"
                  value={recipePerServingSummary(recipe, store)}
                />
                <SummaryPill label="ต้นทุน" value={formatCurrency(recipe.cost)} />
                <SummaryPill label="ราคาขาย/จาน" value={formatCurrency(recipe.pricePerServing)} />
                <SummaryPill label="รายได้" value={formatCurrency(recipe.revenue)} />
                <SummaryPill label={recipeMarginLabel(recipe.margin)} value={formatCurrency(recipe.margin)} />
              </div>

              <div className="mb-3 flex max-h-28 flex-wrap gap-1.5 overflow-auto rounded-lg border border-border bg-muted/30 p-2 sm:mb-4 sm:max-h-none sm:gap-2">
                {recipe.ingredients.slice(0, 4).map((item) => {
                  const ingredient = store.ingredientById.get(item.ingredientId)

                  return (
                    <Badge
                      key={item.ingredientId}
                      variant="secondary"
                      className="h-6 max-w-full text-xs sm:h-7"
                    >
                      {ingredient?.name} {formatNumber(item.quantity)}
                      {ingredient?.unit}
                    </Badge>
                  )
                })}
              </div>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                <Button
                  className="col-span-2 h-11 w-full sm:col-span-1"
                  onClick={() => onPin(recipe.id)}
                  disabled={pinned || isSaving || !isRecipePinButtonEnabled}
                  title={
                    !isRecipePinButtonEnabled
                      ? "ปุ่มปักหมุดเมนูปิดใช้งานชั่วคราว"
                      : undefined
                  }
                >
                  {isSaving ? (
                    <LoaderCircle className="size-4 animate-spin" />
                  ) : (
                    <Pin className="size-4" />
                  )}
                  {pinned ? "ปักหมุดแล้ว" : "ปักหมุดเมนูนี้"}
                </Button>
                <Link
                  href={`/portal/recipes/${recipe.id}/edit`}
                  className={buttonVariants({
                    variant: "outline",
                    className: "h-11 w-full",
                  })}
                >
                  <Pencil className="size-4" />
                  แก้ไข
                </Link>
                <Button
                  variant="outline"
                  className="h-11 w-full border-red-200 text-red-600 hover:bg-red-50 hover:text-red-700"
                  onClick={() => onDelete(recipe.id)}
                  disabled={isSaving}
                >
                  {isSaving ? (
                    <LoaderCircle className="size-4 animate-spin" />
                  ) : (
                    <Trash2 className="size-4" />
                  )}
                  ลบ
                </Button>
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}

export function EasyReceiptRecipeFormPage({
  mode,
  recipeId,
}: {
  mode: "new" | "edit"
  recipeId?: string
}) {
  return (
    <EasyReceiptPortalPage activeView="recipes">
      <RecipeFormView mode={mode} recipeId={recipeId} />
    </EasyReceiptPortalPage>
  )
}

function RecipeFormView({
  mode,
  recipeId,
}: {
  mode: "new" | "edit"
  recipeId?: string
}) {
  const store = useEasyReceipt()
  const router = useRouter()
  const editingRecipe =
    mode === "edit"
      ? store.recipeImpacts.find((recipe: { id: string | undefined }) => recipe.id === recipeId)
      : undefined
  const [recipeDraft, setRecipeDraft] = useState<RecipeFormInput>(() =>
    editingRecipe
      ? draftFromRecipe(editingRecipe)
      : createRecipeDraft()
  )
  const [loadedRecipeId, setLoadedRecipeId] = useState(editingRecipe?.id ?? "")
  const [message, setMessage] = useState("")

  useEffect(() => {
    if (mode !== "edit" || !editingRecipe || loadedRecipeId === editingRecipe.id) {
      return
    }

    const timeoutId = window.setTimeout(() => {
      setRecipeDraft(draftFromRecipe(editingRecipe))
      setLoadedRecipeId(editingRecipe.id)
    }, 0)

    return () => window.clearTimeout(timeoutId)
  }, [editingRecipe, loadedRecipeId, mode])

  function handleRecipeIngredientChange(
    index: number,
    patch: Partial<RecipeIngredient>
  ) {
    setRecipeDraft((current) => ({
      ...current,
      ingredients: current.ingredients.map((item, itemIndex) =>
        itemIndex === index ? { ...item, ...patch } : item
      ),
    }))
  }

  function addRecipeIngredientLine() {
    setRecipeDraft((current) => ({
      ...current,
      ingredients: [
        ...current.ingredients,
        {
          ingredientId: "",
          quantity: 0,
        },
      ],
    }))
  }

  function removeRecipeIngredientLine(index: number) {
    setRecipeDraft((current) => ({
      ...current,
      ingredients: current.ingredients.filter((_, itemIndex) => itemIndex !== index),
    }))
  }

  async function handlePinExistingRecipe(recipeId: string) {
    const result = await store.pinRecipe(recipeId)

    if (!result.ok) {
      showAppToast({
        id: "recipe-pin",
        type: "error",
        title: "ปักหมุดสูตรไม่สำเร็จ",
        description: result.error ?? "ไม่พบสูตรอาหารที่ต้องการปักหมุด",
      })
      return
    }

    showAppToast({
      id: "recipe-pin",
      type: "success",
      title: "ปักหมุดสูตรอาหารแล้ว",
    })
    router.push("/portal/recipes")
  }

  async function handleDeleteExistingRecipe(recipeId: string) {
    const result = await store.deleteRecipe(recipeId)

    showAppToast({
      id: "recipe-delete",
      type: result.ok ? "success" : "error",
      title: result.ok ? "ลบสูตรอาหารแล้ว" : "ลบสูตรอาหารไม่สำเร็จ",
      description: result.ok
        ? undefined
        : (result.error ?? "ไม่สามารถลบสูตรอาหารได้"),
    })
  }

  async function handleSubmitRecipe(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const normalizedDraft = normalizeRecipeDraft(recipeDraft)
    const result =
      mode === "edit" && recipeId
        ? await store.updateRecipe(recipeId, normalizedDraft)
        : await store.addRecipe(normalizedDraft)

    if (!result.ok) {
      setMessage(
        result.error ?? "กรุณากรอกชื่อเมนู และเพิ่มวัตถุดิบอย่างน้อย 1 รายการ"
      )
      return
    }

    if (mode === "new") {
      setRecipeDraft(createRecipeDraft())
      setMessage("")
      showAppToast({
        id: "recipe-save",
        type: "success",
        title: "สร้างสูตรอาหารแล้ว",
        description: "บันทึกไว้ในคลังสูตรเรียบร้อย",
      })
      return
    }

    showAppToast({
      id: "recipe-save",
      type: "success",
      title: "บันทึกการแก้ไขสูตรแล้ว",
    })
    router.push("/portal/recipes")
  }

  if (mode === "edit" && store.isRecipesLoading) {
    return (
      <div className="w-full max-w-4xl">
        <div className="flex min-h-24 items-center gap-3 rounded-lg border border-sky-200 bg-sky-50 px-4 text-sm text-sky-900">
          <LoaderCircle className="size-4 animate-spin" />
          กำลังโหลดข้อมูลสูตรอาหารจาก API
        </div>
      </div>
    )
  }

  if (mode === "edit" && !editingRecipe) {
    return (
      <div className="mx-auto max-w-3xl">
        <Card className="rounded-lg">
          <CardHeader>
            <CardAction>
              <span className="flex size-10 items-center justify-center rounded-lg border border-rose-200 bg-rose-50 text-rose-700">
                <ChefHat className="size-5" />
              </span>
            </CardAction>
            <CardTitle>ไม่พบเมนูสูตรอาหาร</CardTitle>
            <CardDescription>
              เมนูนี้อาจถูกลบแล้ว หรือยังโหลดข้อมูลจากฐานข้อมูลไม่สำเร็จ
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Link
              href="/portal/recipes"
              className={buttonVariants({
                variant: "outline",
                className: "h-11",
              })}
            >
              <ArrowLeft className="size-4" />
              กลับหน้าทดลองสูตรอาหาร
            </Link>
          </CardContent>
        </Card>
      </div>
    )
  }

  if (!store.canEditRecipes) {
    return (
      <div className="mx-auto max-w-3xl">
        <Card className="rounded-lg">
          <CardHeader>
            <CardAction>
              <span className="flex size-10 items-center justify-center rounded-lg border border-amber-200 bg-amber-50 text-amber-700">
                <LockKeyhole className="size-5" />
              </span>
            </CardAction>
            <CardTitle>ไม่มีสิทธิ์แก้ไขสูตรอาหาร</CardTitle>
            <CardDescription>
              บัญชีนี้มีสิทธิ์ดูสูตรอาหาร แต่ไม่มีสิทธิ์เพิ่ม ลบ แก้ไข ปักหมุด หรือปรุงรายการอาหาร
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Link
              href="/portal/recipes"
              className={buttonVariants({
                variant: "outline",
                className: "h-11",
              })}
            >
              <ArrowLeft className="size-4" />
              กลับหน้าทดลองสูตรอาหาร
            </Link>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="w-full max-w-4xl space-y-4 pb-20 sm:pb-0">
      <Link
        href="/portal/recipes"
        className={buttonVariants({
          variant: "ghost",
          className: "h-11 w-fit px-3",
        })}
      >
        <ArrowLeft className="size-4" />
        กลับหน้าทดลองสูตรอาหาร
      </Link>

      {mode === "new" && (
        <RecipePinSelection
          recipes={store.recipeImpacts}
          store={store}
          onPin={handlePinExistingRecipe}
          onDelete={handleDeleteExistingRecipe}
          isSaving={store.isRecipeSaving}
        />
      )}

      <Card className="overflow-visible rounded-lg">
        <CardHeader className="px-3 sm:px-(--card-spacing)">
          <CardTitle className="text-base sm:text-lg">
            {mode === "edit"
              ? "แก้ไขเมนูสูตรอาหาร"
              : "สร้างสูตรใหม่"}
          </CardTitle>
          <CardDescription className="text-xs leading-snug sm:text-sm">
            จัดการชื่อเมนู ราคา จำนวนเสิร์ฟ และวัตถุดิบในสูตร
          </CardDescription>
        </CardHeader>
        <CardContent className="px-3 sm:px-(--card-spacing)">
          <form className="space-y-4" onSubmit={handleSubmitRecipe}>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label className="mb-2 block">ชื่อเมนู</Label>
                <Input
                  className="h-11"
                  value={recipeDraft.name}
                  onChange={(event) =>
                    setRecipeDraft((current) => ({
                      ...current,
                      name: event.target.value,
                    }))
                  }
                  placeholder="เช่น ข้าวกะเพราไก่"
                />
              </div>
              <div>
                <Label className="mb-2 block">หมวดหมู่</Label>
                <Input
                  className="h-11"
                  value={recipeDraft.menuCategory}
                  onChange={(event) =>
                    setRecipeDraft((current) => ({
                      ...current,
                      menuCategory: event.target.value,
                    }))
                  }
                  placeholder="เช่น อาหารจานเดียว"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <FieldNumber
                label="จำนวนเสิร์ฟ"
                value={recipeDraft.yield}
                blankWhenZero
                onChange={(value) =>
                  setRecipeDraft((current) => ({
                    ...current,
                    yield: value,
                  }))
                }
              />
              <FieldNumber
                label="ราคาต่อเสิร์ฟ"
                value={recipeDraft.pricePerServing}
                blankWhenZero
                onChange={(value) =>
                  setRecipeDraft((current) => ({
                    ...current,
                    pricePerServing: value,
                  }))
                }
              />
            </div>

            <div className="space-y-2.5 sm:space-y-3">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <Label>วัตถุดิบในสูตร</Label>
                <Button
                  type="button"
                  variant="outline"
                  className="h-11 w-full sm:w-auto"
                  onClick={addRecipeIngredientLine}
                >
                  <Plus className="size-4" />
                  เพิ่มวัตถุดิบ
                </Button>
              </div>

              {recipeDraft.ingredients.length === 0 && (
                <div className="rounded-lg border border-dashed border-border bg-muted/30 px-3 py-4 text-sm text-muted-foreground">
                  กดเพิ่มวัตถุดิบเพื่อเริ่มกรอกรายการในสูตร
                </div>
              )}

              {recipeDraft.ingredients.map((item, index) => {
                const ingredient = store.ingredientById.get(item.ingredientId)

                return (
                  <div
                    key={`${item.ingredientId}-${index}`}
                    className="grid gap-2.5 rounded-lg border border-border bg-muted/20 p-3 md:grid-cols-[1fr_8rem_2.75rem] md:items-end md:bg-background"
                  >
                    <div className="flex items-center justify-between gap-3 md:hidden">
                      <Badge variant="secondary" className="h-6 px-2.5 text-xs">
                        รายการที่ {index + 1}
                      </Badge>
                      <Button
                        type="button"
                        variant="outline"
                        size="icon-lg"
                        className="size-10 border-red-200 text-red-600 hover:bg-red-50 hover:text-red-700"
                        onClick={() => removeRecipeIngredientLine(index)}
                      >
                        <Trash2 className="size-4" />
                        <span className="sr-only">ลบวัตถุดิบ</span>
                      </Button>
                    </div>
                    <div>
                      <Label className="mb-1.5 block sm:mb-2">วัตถุดิบ</Label>
                      <RecipeIngredientSelect
                        value={item.ingredientId}
                        store={store}
                        onChange={(ingredientId) =>
                          handleRecipeIngredientChange(index, {
                            ingredientId,
                          })
                        }
                      />
                    </div>
                    <div>
                      <Label className="mb-1.5 block sm:mb-2">
                        ปริมาณ
                        {ingredient ? ` (${ingredient.unit})` : ""}
                      </Label>
                      <Input
                        type="number"
                        min="0"
                        step="0.01"
                        className="h-11"
                        value={item.quantity === 0 ? "" : item.quantity}
                        onChange={(event) =>
                          handleRecipeIngredientChange(index, {
                            quantity: toNumber(event.target.value),
                          })
                        }
                      />
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon-lg"
                      className="hidden h-11 w-11 border-red-200 text-red-600 hover:bg-red-50 hover:text-red-700 md:inline-flex"
                      onClick={() => removeRecipeIngredientLine(index)}
                    >
                      <Trash2 className="size-4" />
                      <span className="sr-only">ลบวัตถุดิบ</span>
                    </Button>
                  </div>
                )
              })}
            </div>

            {message && (
              <div className="rounded-lg border border-border bg-muted p-3 text-sm text-muted-foreground">
                {message}
              </div>
            )}

            <div className="grid gap-2 rounded-lg border border-border bg-muted/30 p-3 sm:grid-cols-2">
              <Button
                type="submit"
                className="h-11 w-full text-base sm:h-12 sm:text-sm"
                disabled={store.isRecipeSaving}
              >
                {store.isRecipeSaving ? (
                  <LoaderCircle className="size-4 animate-spin" />
                ) : (
                  <Save className="size-4" />
                )}
                {mode === "edit" ? "บันทึกเมนู" : "สร้างสูตร"}
              </Button>
              <Link
                href="/portal/recipes"
                className={buttonVariants({
                  variant: "outline",
                  className: "h-11 w-full text-base sm:h-12 sm:text-sm",
                })}
              >
                <Minus className="size-4" />
                ยกเลิก
              </Link>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}

function RecipeCard({
  recipe,
  store,
  onUnpin,
  isSaving,
  canEdit,
}: {
  recipe: RecipeImpact
  store: Store
  onUnpin: (recipeId: string) => void
  isSaving: boolean
  canEdit: boolean
}) {
  const recipeStatusLabel = recipe.isCooked
    ? "ปรุงแล้ว"
    : recipe.canProduce
      ? "พร้อมปรุง"
      : "วัตถุดิบไม่พอ"
  const recipeStatusClassName = recipe.isCooked
    ? "border-sky-200 bg-sky-50 text-sky-700"
    : recipe.canProduce
      ? "border-emerald-200 bg-emerald-50 text-emerald-700"
      : "border-red-200 bg-red-50 text-red-700"

  return (
    <Card size="sm" className="rounded-lg">
      <CardHeader className="gap-2 px-3 sm:px-(--card-spacing) max-sm:grid-cols-1">
        <CardAction className="max-sm:col-start-1 max-sm:row-start-1 max-sm:mb-1 max-sm:w-full max-sm:justify-self-stretch">
          <div className="flex items-center justify-between gap-2 sm:justify-end">
            <Badge
              variant="outline"
              className={cn("h-6 text-xs", recipeStatusClassName)}
            >
              {recipeStatusLabel}
            </Badge>
            <Button
              variant="outline"
              className="h-9 border-rose-200 px-3 text-sm text-rose-700 hover:bg-rose-50 hover:text-rose-800 sm:w-9 sm:px-0"
              onClick={() => onUnpin(recipe.id)}
              disabled={!canEdit || isSaving || recipe.isCooked}
            >
              {isSaving ? (
                <LoaderCircle className="size-4 animate-spin" />
              ) : (
                <Pin className="size-4" />
              )}
              <span className="sm:sr-only">ถอนปักหมุด</span>
            </Button>
          </div>
        </CardAction>
        <CardDescription className="truncate text-xs leading-snug sm:text-sm">
          {recipe.menuCategory}
        </CardDescription>
        <CardTitle className="text-base leading-snug sm:text-lg">
          {recipe.name}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 px-3 sm:px-(--card-spacing)">
        <div className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-3">
          <SummaryPill compact label="จำนวน" value={`${recipe.yield} เสิร์ฟ`} />
          <SummaryPill
            compact
            label="ปริมาณทั้งหมด"
            value={recipeCookedWeightSummary(recipe, store)}
          />
          <SummaryPill
            compact
            label="ปริมาณต่อจาน"
            value={recipePerServingSummary(recipe, store)}
          />
          <SummaryPill compact label="ต้นทุน" value={formatCurrency(recipe.cost)} />
          <SummaryPill compact label="ราคาขาย/จาน" value={formatCurrency(recipe.pricePerServing)} />
          <SummaryPill compact label="รายได้" value={formatCurrency(recipe.revenue)} />
          <SummaryPill compact label={recipeMarginLabel(recipe.margin)} value={formatCurrency(recipe.margin)} />
        </div>

        <div className="space-y-2 rounded-lg border border-border bg-muted/30 p-2.5">
          <p className="text-sm font-semibold">วัตถุดิบที่ใช้</p>
          <div className="flex max-h-28 flex-wrap gap-1.5 overflow-auto sm:max-h-none">
            {recipe.ingredients.map((item) => {
              const ingredient = store.ingredientById.get(item.ingredientId)

              return (
                <Badge key={item.ingredientId} variant="secondary" className="h-6 max-w-full text-xs">
                  {ingredient?.name} {formatNumber(item.quantity)}
                  {ingredient?.unit}
                </Badge>
              )
            })}
          </div>
        </div>

        {!recipe.canProduce && !recipe.isCooked && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-2.5 text-sm text-red-800">
            ขาด: {recipe.missingNames.join(", ")}
          </div>
        )}

        {recipe.isCooked ? (
          <div className="rounded-lg border border-sky-200 bg-sky-50 p-2.5 text-sm text-sky-800">
            ปรุงแล้วและตัดสต็อกวัตถุดิบเรียบร้อย
          </div>
        ) : null}
      </CardContent>
    </Card>
  )
}

function RecipeIngredientSelect({
  value,
  store,
  onChange,
}: {
  value: string
  store: Store
  onChange: (value: string) => void
}) {
  const selectedIngredient = store.ingredientById.get(value)
  const [query, setQuery] = useState(selectedIngredient?.name ?? "")
  const [isOpen, setIsOpen] = useState(false)
  const searchTerm = normalizeSearch(query)
  const filteredIngredients = store.ingredients
    .filter((ingredient) => {
      if (!searchTerm) {
        return true
      }

      return [
        ingredient.name,
        ingredient.category,
        ingredient.unit,
        ingredient.supplier,
      ]
        .map(normalizeSearch)
        .some((item) => item.includes(searchTerm))
    })
    .sort((left, right) => {
      const leftName = normalizeSearch(left.name)
      const rightName = normalizeSearch(right.name)
      const leftStarts = leftName.startsWith(searchTerm) ? 0 : 1
      const rightStarts = rightName.startsWith(searchTerm) ? 0 : 1

      if (leftStarts !== rightStarts) {
        return leftStarts - rightStarts
      }

      return left.name.localeCompare(right.name, "th")
    })

  function handleSelectIngredient(ingredientId: string) {
    const ingredient = store.ingredientById.get(ingredientId)

    if (!ingredient) {
      return
    }

    onChange(ingredientId)
    setQuery(ingredient.name)
    setIsOpen(false)
  }

  return (
    <div className="relative">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="search"
          name={`recipe-ingredient-search-${value || "new"}`}
          className="h-11 pl-9"
          value={isOpen ? query : (selectedIngredient?.name ?? query)}
          placeholder="ค้นหาวัตถุดิบ"
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="none"
          spellCheck={false}
          data-lpignore="true"
          data-1p-ignore="true"
          onFocus={() => {
            setQuery(selectedIngredient?.name ?? query)
            setIsOpen(true)
          }}
          onBlur={() => {
            window.setTimeout(() => {
              setQuery(selectedIngredient?.name ?? query)
              setIsOpen(false)
            }, 120)
          }}
          onChange={(event) => {
            setQuery(event.target.value)
            setIsOpen(true)
          }}
        />
      </div>

      {isOpen && (
        <div className="absolute left-0 right-0 top-[calc(100%+0.25rem)] z-50 max-h-80 overflow-auto rounded-lg border border-border bg-popover p-1 text-sm text-popover-foreground shadow-lg">
          {filteredIngredients.length > 0 ? (
            filteredIngredients.map((ingredient) => (
              <button
                key={ingredient.id}
                type="button"
                className={cn(
                  "flex min-h-12 w-full items-center justify-between gap-3 rounded-md px-3 py-2 text-left hover:bg-muted",
                  ingredient.id === value && "bg-muted"
                )}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => handleSelectIngredient(ingredient.id)}
              >
                <span className="min-w-0">
                  <span className="block truncate font-medium">
                    {ingredient.name}
                  </span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {ingredient.category} · {ingredient.supplier}
                  </span>
                </span>
                <Badge variant="secondary" className="h-6 shrink-0">
                  {ingredient.unit}
                </Badge>
              </button>
            ))
          ) : (
            <div className="px-3 py-4 text-center text-sm text-muted-foreground">
              ไม่พบวัตถุดิบที่ตรงกับคำค้น
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function SummaryPill({
  label,
  value,
  compact = false,
}: {
  label: string
  value: string
  compact?: boolean
}) {
  return (
    <div
      className={cn(
        "min-w-0 rounded-lg bg-muted px-2 py-2",
        compact && "py-1.5"
      )}
    >
      <p className="text-xs leading-snug text-muted-foreground">{label}</p>
      <p
        className={cn(
          "break-words font-semibold leading-tight",
          compact && "text-sm"
        )}
      >
        {value}
      </p>
    </div>
  )
}

function BranchAccessCell({
  member,
  store,
}: {
  member: Store["members"][number]
  store: Store
}) {
  const forceAll = member.role === "owner"
  const selectionMode = member.role === "manager" ? "multiple" : "single"
  const memberBranchIds =
    member.role === "manager" ? member.branchIds : member.branchIds.slice(0, 1)
  const selectedBranchIds = forceAll
    ? store.branches.map((branch) => branch.id)
    : memberBranchIds
  const selectedBranches = selectedBranchIds
    .map((branchId) =>
      store.branches.find((branch) => branch.id === branchId)
    )
    .filter((branch): branch is Store["branches"][number] => Boolean(branch))
  const editable = store.canManageMembers && !forceAll
  const branchOptions = store.accessibleBranches
  const previewBranches = selectedBranches.slice(0, 2)
  const hiddenCount = Math.max(0, selectedBranches.length - previewBranches.length)
  const summary =
    selectedBranches.length > 0
      ? `${selectedBranches.length} สาขา`
      : "ยังไม่กำหนด"

  function updateBranches(nextBranchIds: string[]) {
    store.updateMemberBranches(member.id, nextBranchIds)
  }

  function toggleBranch(branchId: string) {
    if (!editable) {
      return
    }

    const selectedIds = new Set(selectedBranchIds)

    if (selectedIds.has(branchId)) {
      if (selectionMode === "single" || selectedBranchIds.length === 1) {
        return
      }

      updateBranches(selectedBranchIds.filter((item) => item !== branchId))
      return
    }

    if (selectionMode === "single") {
      updateBranches([branchId])
      return
    }

    updateBranches([...selectedBranchIds, branchId])
  }

  const summaryContent = (
    <div className="min-w-0">
      <div className="mb-1 flex flex-wrap items-center gap-1.5">
        {previewBranches.length > 0 ? (
          previewBranches.map((branch) => (
            <Badge key={branch.id} variant="secondary" className="h-6 max-w-32 truncate px-2 text-xs">
              {branch.name}
            </Badge>
          ))
        ) : (
          <Badge variant="outline" className="h-6 border-amber-200 px-2 text-xs text-amber-700">
            ยังไม่กำหนด
          </Badge>
        )}
        {hiddenCount > 0 && (
          <Badge variant="outline" className="h-6 px-2 text-xs">
            +{hiddenCount}
          </Badge>
        )}
      </div>
      <p className="truncate text-xs text-muted-foreground">
        {forceAll
          ? "เห็นทุกสาขาอัตโนมัติ"
          : selectedBranches[0]
            ? `${selectedBranches[0].code} · ${summary}`
            : summary}
      </p>
    </div>
  )

  if (!editable) {
    return <div className="max-w-72">{summaryContent}</div>
  }

  return (
    <Popover>
      <PopoverTrigger
        render={
          <Button
            type="button"
            variant="outline"
            className="h-auto min-h-11 w-full max-w-72 justify-between gap-3 px-3 py-2 text-left"
          />
        }
      >
        <div className="flex min-w-0 items-center gap-2">
          <Building2 className="size-4 shrink-0 text-muted-foreground" />
          {summaryContent}
        </div>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-80">
        <div>
          <p className="font-semibold">สาขาที่เข้าถึง</p>
          <p className="text-xs text-muted-foreground">
            {selectionMode === "multiple"
              ? "เลือกได้หลายสาขาสำหรับผู้ดูแลระบบ"
              : "เลือกได้ 1 สาขาสำหรับพนักงาน"}
          </p>
        </div>
        <div className="max-h-72 overflow-y-auto pr-1">
          <div className="grid gap-1.5">
            {branchOptions.map((branch) => {
              const selected = selectedBranchIds.includes(branch.id)

              return (
                <button
                  key={branch.id}
                  type="button"
                  className={cn(
                    "flex min-h-10 items-center justify-between gap-3 rounded-lg border border-border px-3 py-2 text-left text-sm transition hover:bg-muted",
                    selected && "border-sky-200 bg-sky-50 text-sky-950"
                  )}
                  onClick={() => toggleBranch(branch.id)}
                >
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{branch.name}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {branch.code} · {branch.location}
                    </span>
                  </span>
                  {selected && <CircleCheck className="size-4 shrink-0 text-sky-700" />}
                </button>
              )
            })}
          </div>
        </div>
      </PopoverContent>
    </Popover>
  )
}

function BranchAccessPicker({
  value,
  store,
  onChange,
  disabled = false,
  forceAll = false,
  selectionMode = "multiple",
}: {
  value: string[]
  store: Store
  onChange: (value: string[]) => void
  disabled?: boolean
  forceAll?: boolean
  selectionMode?: "single" | "multiple"
}) {
  const branchOptions = forceAll ? store.branches : store.accessibleBranches
  const selectedIds = new Set(forceAll ? store.branches.map((branch) => branch.id) : value)

  function toggleBranch(branchId: string) {
    if (disabled || forceAll) {
      return
    }

    if (selectedIds.has(branchId)) {
      if (selectionMode === "single") {
        return
      }

      if (value.length === 1) {
        return
      }

      onChange(value.filter((item) => item !== branchId))
      return
    }

    if (selectionMode === "single") {
      onChange([branchId])
      return
    }

    onChange([...value, branchId])
  }

  return (
    <div className="rounded-lg bg-muted/40 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground sm:text-sm">
          {forceAll
            ? "เจ้าของระบบเข้าถึงทุกสาขาโดยอัตโนมัติ"
            : selectionMode === "multiple"
              ? "เลือกได้หลายสาขาสำหรับผู้ดูแลระบบ"
              : "เลือกได้ 1 สาขาสำหรับพนักงาน"}
        </p>
        <Badge variant="outline" className="h-6 shrink-0 bg-background px-2 text-xs">
          {selectedIds.size} สาขา
        </Badge>
      </div>

      <div className="mt-3 grid max-h-72 gap-2 overflow-y-auto pr-1 md:grid-cols-2 xl:grid-cols-3">
        {branchOptions.map((branch) => {
          const selected = selectedIds.has(branch.id)

          return (
            <button
              key={branch.id}
              type="button"
              className={cn(
                "flex min-h-14 items-center justify-between gap-3 rounded-lg border border-border bg-background px-3 py-2 text-left text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
                selected && "border-sky-300 bg-sky-50 text-sky-950",
                !disabled && !forceAll && "hover:bg-muted",
                (disabled || forceAll) && "cursor-default opacity-90"
              )}
              aria-pressed={selected}
              onClick={() => toggleBranch(branch.id)}
            >
              <span className="min-w-0">
                <span className="block truncate font-medium">{branch.name}</span>
                <span className="block truncate text-xs text-muted-foreground">
                  {branch.code} · {branch.location}
                </span>
              </span>
              {selected && (
                <CircleCheck className="size-4 shrink-0 text-sky-700" />
              )}
            </button>
          )
        })}
      </div>

      {forceAll && (
        <p className="mt-2 text-xs text-muted-foreground">
          สิทธิ์นี้เปลี่ยนแปลงไม่ได้สำหรับบัญชีเจ้าของระบบ
        </p>
      )}
    </div>
  )
}

export function EasyReceiptMemberFormPage() {
  return (
    <EasyReceiptPortalPage activeView="members">
      <MemberFormView />
    </EasyReceiptPortalPage>
  )
}

function BudgetsView({ store }: { store: Store }) {
  const [budgetDrafts, setBudgetDrafts] = useState<Record<string, string>>({})
  const [unlimitedDrafts, setUnlimitedDrafts] = useState<Record<string, boolean>>(
    {}
  )
  const branches = store.accessibleBranches
  const limitedBranches = branches.filter(
    (branch) => branch.dailyPurchaseBudget !== null
  )
  const totalDailyBudget = limitedBranches.reduce(
    (total, branch) => total + (branch.dailyPurchaseBudget ?? 0),
    0
  )
  const overBudgetCount = branches.filter((branch) => {
    const budget = branch.dailyPurchaseBudget

    return budget !== null && (store.dailyBudgetUsageByBranch[branch.id] ?? 0) > budget
  }).length

  async function handleSaveBudget(branchId: string) {
    const branch = branches.find((item) => item.id === branchId)

    if (!branch) {
      return
    }

    const isUnlimited =
      unlimitedDrafts[branchId] ?? (branch.dailyPurchaseBudget === null)
    const budgetValue =
      budgetDrafts[branchId] ??
      (branch.dailyPurchaseBudget === null ? "" : String(branch.dailyPurchaseBudget))
    const result = await store.updateBranchBudget(
      branchId,
      isUnlimited ? null : toNumber(budgetValue)
    )

    showAppToast({
      id: `budget-${branchId}`,
      type: result.ok ? "success" : "error",
      title: result.ok ? "บันทึกงบรายวันแล้ว" : "บันทึกงบไม่สำเร็จ",
      description: result.ok
        ? branch.name
        : (result.error ?? "ไม่สามารถบันทึกงบรายวันได้"),
    })
  }

  return (
    <div className="space-y-5">
      <section className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <MetricCard
          label="สาขาที่จัดการได้"
          value={`${branches.length} สาขา`}
          helper="ตามสิทธิ์ของบัญชีนี้"
          icon={Building2}
          tone="border-sky-200 bg-sky-50 text-sky-800"
        />
        <MetricCard
          label="ตั้งงบแล้ว"
          value={`${limitedBranches.length} สาขา`}
          helper="สาขาที่มีเพดานรายวัน"
          icon={CircleCheck}
          tone="border-emerald-200 bg-emerald-50 text-emerald-800"
        />
        <MetricCard
          label="งบรวมรายวัน"
          value={formatCurrency(totalDailyBudget)}
          helper="รวมเฉพาะสาขาที่จำกัดงบ"
          icon={CircleDollarSign}
          tone="border-lime-200 bg-lime-50 text-lime-800"
        />
        <MetricCard
          label="เกินงบวันนี้"
          value={`${overBudgetCount} สาขา`}
          helper="คำนวณจากใบซื้อที่บันทึกวันนี้"
          icon={AlertTriangle}
          tone="border-red-200 bg-red-50 text-red-800"
        />
      </section>

      <section className="rounded-lg border border-border bg-background">
        <div className="border-b border-border p-4 sm:p-5">
          <div className="flex items-center gap-2">
            <CircleDollarSign className="size-5 text-lime-700" />
            <h2 className="text-lg font-semibold">จัดการงบรายวันของสาขา</h2>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            กำหนด budget ต่อวันเพื่อควบคุม cost ของใบสั่งซื้อวัตถุดิบแต่ละสาขา
          </p>
          {!store.canManageBranchBudget && (
            <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
              บัญชีนี้ดูงบรายวันได้ แต่ไม่มีสิทธิ์แก้ไขงบของสาขา
            </div>
          )}
        </div>

        <div className="table-scroll">
          <FreezableTable className="min-w-[58rem]">
            <TableHeader>
              <TableRow>
                <TableHead className="w-72">สาขา</TableHead>
                <TableHead className="w-36 text-right">ใช้วันนี้</TableHead>
                <TableHead className="w-36 text-right">งบปัจจุบัน</TableHead>
                <TableHead className="w-36 text-right">คงเหลือวันนี้</TableHead>
                <TableHead className="w-56">ตั้งค่า</TableHead>
                <TableHead className="w-40 text-right">บันทึก</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {branches.map((branch) => {
                const isUnlimited =
                  unlimitedDrafts[branch.id] ?? (branch.dailyPurchaseBudget === null)
                const budgetValue =
                  budgetDrafts[branch.id] ??
                  (branch.dailyPurchaseBudget === null
                    ? ""
                    : String(branch.dailyPurchaseBudget))
                const usedToday = store.dailyBudgetUsageByBranch[branch.id] ?? 0
                const currentBudget = branch.dailyPurchaseBudget
                const remaining =
                  currentBudget === null ? null : Math.max(currentBudget - usedToday, 0)
                const isOverBudget =
                  currentBudget !== null && usedToday > currentBudget
                return (
                  <TableRow key={branch.id}>
                    <TableCell>
                      <p className="font-semibold">{branch.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {branch.code} · {branch.location}
                      </p>
                    </TableCell>
                    <TableCell className="text-right font-medium">
                      {formatCurrency(usedToday)}
                    </TableCell>
                    <TableCell className="text-right font-semibold">
                      {currentBudget === null
                        ? "ไม่จำกัด"
                        : formatCurrency(currentBudget)}
                    </TableCell>
                    <TableCell
                      className={cn(
                        "text-right font-semibold",
                        isOverBudget && "text-red-700"
                      )}
                    >
                      {remaining === null ? "ไม่จำกัด" : formatCurrency(remaining)}
                    </TableCell>
                    <TableCell>
                      <div className="grid grid-cols-[auto_1fr] gap-2">
                        <button
                          type="button"
                          className={cn(
                            "h-10 rounded-lg border px-3 text-sm font-medium",
                            isUnlimited
                              ? "border-sky-300 bg-sky-50 text-sky-800"
                              : "border-border text-muted-foreground"
                          )}
                          disabled={!store.canManageBranchBudget}
                          onClick={() =>
                            setUnlimitedDrafts((current) => ({
                              ...current,
                              [branch.id]: !isUnlimited,
                            }))
                          }
                        >
                          {isUnlimited ? "ไม่จำกัด" : "จำกัด"}
                        </button>
                        <Input
                          type="number"
                          min="0"
                          step="0.01"
                          className="h-10"
                          disabled={isUnlimited || !store.canManageBranchBudget}
                          value={budgetValue}
                          onChange={(event) =>
                            setBudgetDrafts((current) => ({
                              ...current,
                              [branch.id]: event.target.value,
                            }))
                          }
                        />
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        type="button"
                        className="h-10"
                        disabled={
                          !store.canManageBranchBudget ||
                          store.isBranchBudgetSaving
                        }
                        onClick={() => handleSaveBudget(branch.id)}
                      >
                        {store.isBranchBudgetSaving ? (
                          <LoaderCircle className="size-4 animate-spin" />
                        ) : (
                          <Save className="size-4" />
                        )}
                        บันทึก
                      </Button>
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </FreezableTable>
        </div>
      </section>
    </div>
  )
}

type BranchStatusFilter = "active" | "inactive" | "all"

function BranchesView({ store }: { store: Store }) {
  const [search, setSearch] = useState("")
  const deferredSearch = useDeferredValue(search.trim().toLocaleLowerCase("th"))
  const [statusFilter, setStatusFilter] = useState<BranchStatusFilter>("active")
  const activeBranchCount = store.managedBranches.filter(
    (branch) => branch.isActive
  ).length
  const filteredBranches = store.managedBranches.filter((branch) => {
    const matchesStatus =
      statusFilter === "all" ||
      (statusFilter === "active" ? branch.isActive : !branch.isActive)
    const searchable = `${branch.code} ${branch.name} ${branch.location}`.toLocaleLowerCase("th")

    return matchesStatus && (!deferredSearch || searchable.includes(deferredSearch))
  })

  return (
    <div className="space-y-4 pb-20 sm:space-y-5 sm:pb-0">
      <section className="rounded-lg border border-border bg-background p-3 sm:p-4">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <h2 className="text-base font-semibold sm:text-lg">สาขาในองค์กร</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              จัดการชื่อ ที่ตั้ง และสถานะสาขา โดยประวัติการทำงานเดิมจะถูกเก็บไว้เสมอ
            </p>
          </div>
          <Link
            href="/portal/branches/new"
            className={buttonVariants({ className: "h-11 w-full sm:w-fit" })}
          >
            <Plus className="size-4" />
            เพิ่มสาขา
          </Link>
        </div>

        <div className="mt-4 grid gap-3 md:grid-cols-[minmax(0,1fr)_auto] md:items-end">
          <div>
            <Label htmlFor="branch-search" className="mb-2 block">
              ค้นหาสาขา
            </Label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="branch-search"
                className="h-11 pl-9"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="ค้นหาจากรหัส ชื่อ หรือที่ตั้ง"
              />
            </div>
          </div>
          <div>
            <Label className="mb-2 block">สถานะสาขา</Label>
            <Tabs
              value={statusFilter}
              onValueChange={(value) => {
                if (value === "active" || value === "inactive" || value === "all") {
                  setStatusFilter(value)
                }
              }}
            >
              <TabsList
                aria-label="สถานะสาขา"
                className="grid h-11 w-full grid-cols-3 md:w-72"
              >
                <TabsTrigger value="active">ใช้งาน</TabsTrigger>
                <TabsTrigger value="inactive">ปิดใช้งาน</TabsTrigger>
                <TabsTrigger value="all">ทั้งหมด</TabsTrigger>
              </TabsList>
            </Tabs>
          </div>
        </div>
      </section>

      {store.branchError && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-900">
          <p className="font-medium">โหลดหรือบันทึกข้อมูลสาขาไม่สำเร็จ</p>
          <p className="mt-1">{store.branchError}</p>
        </div>
      )}

      {store.isManagedBranchesLoading ? (
        <div role="status" className="flex items-center justify-center gap-2 py-10 text-sm text-muted-foreground">
          <LoaderCircle aria-hidden="true" className="size-4 animate-spin motion-reduce:animate-none" />
          กำลังโหลดรายการสาขา...
        </div>
      ) : filteredBranches.length === 0 ? (
        <div className="rounded-lg border border-border bg-background px-4 py-10 text-center">
          <Building2 className="mx-auto size-8 text-muted-foreground" />
          <h3 className="mt-3 font-semibold">
            {store.managedBranches.length === 0 ? "ยังไม่มีสาขา" : "ไม่พบสาขาที่ค้นหา"}
          </h3>
          <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
            {store.managedBranches.length === 0
              ? "เพิ่มสาขาแรกเพื่อเริ่มกำหนดสมาชิกและบันทึกข้อมูลการทำงาน"
              : "ลองเปลี่ยนคำค้นหาหรือตัวกรองสถานะ"}
          </p>
          {store.managedBranches.length === 0 && (
            <Link href="/portal/branches/new" className={buttonVariants({ className: "mt-4 h-11" })}>
              <Plus className="size-4" />
              เพิ่มสาขาแรก
            </Link>
          )}
        </div>
      ) : (
        <>
          <div className="hidden table-scroll rounded-lg border border-border bg-background md:block">
            <Table>
              <TableHeader className="bg-muted/40">
                <TableRow>
                  <TableHead className="min-w-64">สาขา</TableHead>
                  <TableHead className="min-w-64">ที่ตั้ง</TableHead>
                  <TableHead className="w-36">สมาชิก</TableHead>
                  <TableHead className="w-32">สถานะ</TableHead>
                  <TableHead className="w-64 text-right">จัดการ</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredBranches.map((branch) => (
                  <TableRow key={branch.id} className="hover:bg-muted/30">
                    <TableCell>
                      <p className="font-semibold">{branch.name}</p>
                      <p className="text-xs text-muted-foreground">รหัส {branch.code}</p>
                    </TableCell>
                    <TableCell className="text-muted-foreground">{branch.location}</TableCell>
                    <TableCell>{branch.assignedMemberCount} คน</TableCell>
                    <TableCell><BranchStatusBadge isActive={branch.isActive} /></TableCell>
                    <TableCell className="text-right">
                      <BranchActions branch={branch} activeBranchCount={activeBranchCount} store={store} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          <div className="divide-y divide-border rounded-lg border border-border bg-background md:hidden">
            {filteredBranches.map((branch) => (
              <div key={branch.id} className="p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold">{branch.name}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">รหัส {branch.code}</p>
                  </div>
                  <BranchStatusBadge isActive={branch.isActive} />
                </div>
                <p className="mt-3 text-sm text-muted-foreground">{branch.location}</p>
                <p className="mt-1 text-xs text-muted-foreground">สมาชิก {branch.assignedMemberCount} คน</p>
                <div className="mt-4">
                  <BranchActions branch={branch} activeBranchCount={activeBranchCount} store={store} mobile />
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  )
}

function BranchStatusBadge({ isActive }: { isActive: boolean }) {
  return (
    <Badge
      variant="outline"
      className={cn(
        "h-7 shrink-0",
        isActive
          ? "border-emerald-200 bg-emerald-50 text-emerald-800"
          : "border-slate-200 bg-slate-50 text-slate-700"
      )}
    >
      {isActive ? "ใช้งาน" : "ปิดใช้งาน"}
    </Badge>
  )
}

function BranchActions({
  branch,
  activeBranchCount,
  store,
  mobile = false,
}: {
  branch: ManagedBranch
  activeBranchCount: number
  store: Store
  mobile?: boolean
}) {
  async function handleRestore() {
    const result = await store.restoreBranch(branch.id)
    showAppToast({
      id: `branch-restore-${branch.id}`,
      type: result.ok ? "success" : "error",
      title: result.ok ? "เปิดใช้งานสาขาแล้ว" : "เปิดใช้งานสาขาไม่สำเร็จ",
      description: result.ok ? branch.name : result.error,
    })
  }

  return (
    <div className={cn("inline-flex gap-2", mobile && "grid w-full grid-cols-2")}>
      <BranchEditDialog branch={branch} store={store} className={mobile ? "h-11 w-full" : undefined} />
      {branch.isActive ? (
        <BranchDeactivateDialog
          branch={branch}
          activeBranchCount={activeBranchCount}
          store={store}
          className={mobile ? "h-11 w-full" : undefined}
        />
      ) : (
        <Button
          type="button"
          variant="outline"
          className={cn("h-9", mobile && "h-11 w-full")}
          disabled={store.isBranchSaving}
          onClick={handleRestore}
        >
          {store.isBranchSaving ? <LoaderCircle className="size-4 animate-spin motion-reduce:animate-none" /> : <CircleCheck className="size-4" />}
          เปิดใช้งาน
        </Button>
      )}
    </div>
  )
}

function BranchEditDialog({ branch, store, className }: { branch: ManagedBranch; store: Store; className?: string }) {
  const [open, setOpen] = useState(false)
  const [name, setName] = useState(branch.name)
  const [location, setLocation] = useState(branch.location)
  const [message, setMessage] = useState("")

  function openEditor() {
    setName(branch.name)
    setLocation(branch.location)
    setMessage("")
    setOpen(true)
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const result = await store.updateBranchDetails(branch.id, { name, location })
    if (!result.ok) {
      setMessage(result.error ?? "ไม่สามารถบันทึกข้อมูลสาขาได้")
      return
    }

    setOpen(false)
    showAppToast({ id: `branch-edit-${branch.id}`, type: "success", title: "บันทึกข้อมูลสาขาแล้ว", description: name.trim() })
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <Button type="button" variant="outline" className={cn("h-9", className)} onClick={openEditor}>
        <Pencil className="size-4" />
        แก้ไข
      </Button>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>แก้ไขสาขา</DialogTitle>
          <DialogDescription>แก้ไขชื่อและที่ตั้งของสาขา รหัสสาขาจะไม่เปลี่ยน</DialogDescription>
        </DialogHeader>
        <form className="space-y-4 px-4 pb-4" onSubmit={handleSubmit}>
          <div>
            <Label htmlFor={`branch-code-${branch.id}`} className="mb-2 block">รหัสสาขา</Label>
            <Input id={`branch-code-${branch.id}`} className="h-11" value={branch.code} disabled />
            <p className="mt-1.5 text-xs text-muted-foreground">รหัสสาขาถูกล็อกเพื่อป้องกันการเชื่อมต่อข้อมูลคลาดเคลื่อน</p>
          </div>
          <div>
            <Label htmlFor={`branch-name-${branch.id}`} className="mb-2 block">ชื่อสาขา</Label>
            <Input id={`branch-name-${branch.id}`} className="h-11" value={name} maxLength={160} onChange={(event) => setName(event.target.value)} required />
          </div>
          <div>
            <Label htmlFor={`branch-location-${branch.id}`} className="mb-2 block">ที่ตั้ง</Label>
            <Input id={`branch-location-${branch.id}`} className="h-11" value={location} maxLength={180} onChange={(event) => setLocation(event.target.value)} required />
          </div>
          {message && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-900">{message}</p>}
          <DialogFooter className="p-0 pt-2">
            <Button type="button" variant="outline" className="h-11" onClick={() => setOpen(false)}>ยกเลิก</Button>
            <Button type="submit" className="h-11" disabled={store.isBranchSaving || !name.trim() || !location.trim()}>
              {store.isBranchSaving ? <LoaderCircle className="size-4 animate-spin motion-reduce:animate-none" /> : <Save className="size-4" />}
              บันทึกการแก้ไข
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function BranchDeactivateDialog({ branch, activeBranchCount, store, className }: { branch: ManagedBranch; activeBranchCount: number; store: Store; className?: string }) {
  const [open, setOpen] = useState(false)
  const [message, setMessage] = useState("")
  const blocker =
    activeBranchCount <= 1
      ? "สาขานี้เป็นสาขาสุดท้ายขององค์กร จึงไม่สามารถปิดใช้งานได้"
      : branch.soleAccessMemberCount > 0
        ? `มีสมาชิก ${branch.soleAccessMemberCount} คนที่ไม่มีสาขาใช้งานอื่น กรุณาย้ายสมาชิกก่อน`
        : ""

  async function handleDeactivate() {
    const result = await store.deactivateBranch(branch.id)
    if (!result.ok) {
      setMessage(result.error ?? "ไม่สามารถปิดใช้งานสาขาได้")
      return
    }

    setOpen(false)
    showAppToast({ id: `branch-deactivate-${branch.id}`, type: "success", title: "ปิดใช้งานสาขาแล้ว", description: `${branch.name} ถูกนำออกจากงานประจำ แต่ประวัติทั้งหมดจะยังอยู่` })
  }

  return (
    <Dialog open={open} onOpenChange={(nextOpen) => { setOpen(nextOpen); if (nextOpen) setMessage("") }}>
      <Button type="button" variant="destructive" className={cn("h-9", className)} onClick={() => setOpen(true)}>
        <Trash2 className="size-4" />
        ปิดใช้งาน
      </Button>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>ปิดใช้งาน “{branch.name}”</DialogTitle>
          <DialogDescription>สาขาจะหายจากตัวเลือก งานประจำ และรายงานใหม่ แต่ข้อมูลซื้อ สต็อก และประวัติเดิมจะไม่ถูกลบ</DialogDescription>
        </DialogHeader>
        {blocker && (
          <div className="mx-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">
            <p>{blocker}</p>
            {branch.soleAccessMemberCount > 0 && (
              <Link href="/portal/members" className="mt-2 inline-flex font-medium text-primary underline-offset-2 hover:underline">ไปจัดการสมาชิก</Link>
            )}
          </div>
        )}
        {message && <p role="alert" className="mx-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-900">{message}</p>}
        <DialogFooter>
          <Button type="button" variant="outline" className="h-11" onClick={() => setOpen(false)}>เก็บสาขาไว้</Button>
          <Button type="button" variant="destructive" className="h-11" disabled={Boolean(blocker) || store.isBranchSaving} onClick={handleDeactivate}>
            {store.isBranchSaving ? <LoaderCircle className="size-4 animate-spin motion-reduce:animate-none" /> : <Trash2 className="size-4" />}
            ปิดใช้งานสาขา
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export function EasyReceiptBranchFormPage() {
  return (
    <EasyReceiptPortalPage activeView="branches">
      <BranchFormView />
    </EasyReceiptPortalPage>
  )
}

function BranchFormView() {
  const store = useEasyReceipt()
  const router = useRouter()
  const [code, setCode] = useState("")
  const [name, setName] = useState("")
  const [location, setLocation] = useState("")
  const [message, setMessage] = useState("")

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const result = await store.createBranch({ code, name, location })
    if (!result.ok) {
      setMessage(result.error ?? "ไม่สามารถเพิ่มสาขาได้")
      return
    }

    showAppToast({ id: "branch-create", type: "success", title: "เพิ่มสาขาแล้ว", description: name.trim() })
    router.push("/portal/branches")
  }

  return (
    <div className="space-y-4">
      <Link href="/portal/branches" className={buttonVariants({ variant: "ghost", className: "h-11 w-fit px-2" })}>
        <ArrowLeft className="size-4" />
        กลับหน้าจัดการสาขา
      </Link>
      <Card className="rounded-lg">
        <CardHeader>
          <CardAction><span className="flex size-10 items-center justify-center rounded-lg border border-blue-200 bg-blue-50 text-blue-700"><Building2 className="size-5" /></span></CardAction>
          <CardTitle>เพิ่มสาขา</CardTitle>
          <CardDescription>สร้างพื้นที่ทำงานใหม่พร้อมคลังวัตถุดิบเริ่มต้น และให้ Owner ทุกคนเข้าถึงโดยอัตโนมัติ</CardDescription>
        </CardHeader>
        <CardContent>
          <form className="space-y-4" onSubmit={handleSubmit}>
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <Label htmlFor="new-branch-code" className="mb-2 block">รหัสสาขา</Label>
                <Input id="new-branch-code" className="h-11 uppercase" value={code} maxLength={20} pattern="[A-Za-z0-9_-]+" onChange={(event) => setCode(event.target.value.toUpperCase())} placeholder="เช่น BKK01" required aria-describedby="new-branch-code-help" />
                <p id="new-branch-code-help" className="mt-1.5 text-xs text-muted-foreground">ใช้ตัวอักษรอังกฤษ ตัวเลข _ หรือ - และเปลี่ยนไม่ได้หลังสร้าง</p>
              </div>
              <div>
                <Label htmlFor="new-branch-name" className="mb-2 block">ชื่อสาขา</Label>
                <Input id="new-branch-name" className="h-11" value={name} maxLength={160} onChange={(event) => setName(event.target.value)} placeholder="เช่น สาขาโรงเรียนกลาง" required />
              </div>
            </div>
            <div>
              <Label htmlFor="new-branch-location" className="mb-2 block">ที่ตั้ง</Label>
              <Input id="new-branch-location" className="h-11" value={location} maxLength={180} onChange={(event) => setLocation(event.target.value)} placeholder="เช่น อำเภอเมืองนครราชสีมา" required />
            </div>
            <div className="rounded-lg bg-muted/50 p-3 text-sm text-muted-foreground">สาขาใหม่จะเริ่มแบบไม่จำกัดงบรายวัน สามารถตั้งงบภายหลังได้จากเมนู “งบรายวัน”</div>
            {message && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-900">{message}</p>}
            <div className="grid gap-2 sm:grid-cols-2">
              <Button type="submit" className="h-11" disabled={store.isBranchSaving || !code.trim() || !name.trim() || !location.trim()}>
                {store.isBranchSaving ? <LoaderCircle className="size-4 animate-spin motion-reduce:animate-none" /> : <Plus className="size-4" />}
                เพิ่มสาขา
              </Button>
              <Link href="/portal/branches" className={buttonVariants({ variant: "outline", className: "h-11" })}>ยกเลิก</Link>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}

function MembersView({ store }: { store: Store }) {
  const addMemberButton = store.canManageMembers ? (
    <Link
      href="/portal/members/new"
      className={buttonVariants({
        className: "h-11 w-full sm:w-fit",
      })}
    >
      <UserPlus className="size-4" />
      เพิ่มสมาชิก
    </Link>
  ) : (
    <Button className="h-11 w-full sm:w-fit" disabled>
      <UserPlus className="size-4" />
      เพิ่มสมาชิก
    </Button>
  )

  return (
    <div className="space-y-4 pb-20 sm:space-y-5 sm:pb-0">
      <section className="grid grid-cols-2 gap-2 sm:gap-3 xl:grid-cols-3">
        <MetricCard
          label="สมาชิกทั้งหมด"
          value={`${store.memberStats.total} คน`}
          helper="รวมทุกสถานะบัญชี"
          icon={Users}
          tone="border-cyan-200 bg-cyan-50 text-cyan-800"
        />
        <MetricCard
          label="ใช้งานอยู่"
          value={`${store.memberStats.active} คน`}
          helper="เข้าสู่ระบบได้ทันที"
          icon={CircleCheck}
          tone="border-emerald-200 bg-emerald-50 text-emerald-800"
        />
        <MetricCard
          label="ผู้ดูแล"
          value={`${store.memberStats.managers} คน`}
          helper="Owner และผู้ดูแลระบบ"
          icon={ShieldCheck}
          tone="border-sky-200 bg-sky-50 text-sky-800"
        />
      </section>

      <section className="space-y-3">
        <div className="rounded-lg border border-border bg-background p-3 sm:p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-base font-semibold sm:text-lg">การจัดการสมาชิก</h2>
              <p className="text-xs text-muted-foreground sm:text-sm">
                ปรับสิทธิ์และสถานะการเข้าใช้งานระบบ
              </p>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <Badge
                variant="outline"
                className={cn(
                  "h-7 w-fit",
                  store.canManageMembers
                    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                    : "border-amber-200 bg-amber-50 text-amber-700"
                )}
              >
                {store.canManageMembers ? "แก้ไขได้" : "อ่านได้อย่างเดียว"}
              </Badge>
              {addMemberButton}
            </div>
          </div>
        </div>

        <div className="table-scroll rounded-lg border border-border bg-background">
          <FreezableTable className="min-w-[64rem] text-sm">
            <TableHeader className="bg-muted/40">
              <TableRow>
                <TableHead className="w-[24rem]">สมาชิก</TableHead>
                <TableHead className="min-w-72">สาขา</TableHead>
                <TableHead className="w-40">สิทธิ์</TableHead>
                <TableHead className="w-40">สถานะ</TableHead>
                <TableHead className="w-36">ใช้งานล่าสุด</TableHead>
                <TableHead className="w-32">วันที่เพิ่ม</TableHead>
                <TableHead className="w-32 text-right">จัดการ</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {store.members.map((member) => (
                <TableRow key={member.id} className="hover:bg-muted/30">
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted">
                        <UserRound className="size-4 text-muted-foreground" />
                      </div>
                      <div className="min-w-0">
                        <p className="truncate font-semibold">{member.name}</p>
                        <p className="truncate text-xs text-muted-foreground">
                          @{member.username}
                        </p>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="min-w-72">
                    <BranchAccessCell member={member} store={store} />
                  </TableCell>
                  <TableCell>
                    {store.canManageMembers ? (
                      <RoleSelect
                        value={member.role}
                        onChange={(nextRole) =>
                          store.updateMemberRole(member.id, nextRole)
                        }
                      />
                    ) : (
                      <Badge variant="secondary" className="h-7">
                        {memberRoleLabel(member.role)}
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell>
                    {store.canManageMembers ? (
                      <StatusSelect
                        value={member.status}
                        onChange={(nextStatus) =>
                          store.updateMemberStatus(member.id, nextStatus)
                        }
                      />
                    ) : (
                      <Badge
                        variant="outline"
                        className={cn(
                          "h-7",
                          memberStatusClassName(member.status)
                        )}
                      >
                        {memberStatusLabel(member.status)}
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell className="text-muted-foreground">{member.lastActive}</TableCell>
                  <TableCell className="text-muted-foreground">{member.joinedAt}</TableCell>
                  <TableCell className="text-right">
                    <MemberEditDialog member={member} store={store} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </FreezableTable>
        </div>
      </section>
    </div>
  )
}

function MemberFormView() {
  const store = useEasyReceipt()
  const router = useRouter()
  const [name, setName] = useState("")
  const [username, setUsername] = useState("")
  const [password, setPassword] = useState("")
  const [role, setRole] = useState<MemberRole>("staff")
  const [branchIds, setBranchIds] = useState<string[]>(() =>
    store.activeBranchId
      ? [store.activeBranchId]
      : store.accessibleBranches.slice(0, 1).map((branch) => branch.id)
  )
  const [message, setMessage] = useState("")

  async function handleAddMember(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (!store.canManageMembers) {
      setMessage("บัญชีนี้ไม่มีสิทธิ์จัดการสมาชิก")
      return
    }

    const nextBranchIds =
      role === "owner"
        ? store.branches.map((branch) => branch.id)
        : branchIds
    const ok = await store.addMember({
      name,
      username,
      password,
      role,
      branchIds: nextBranchIds,
    })

    if (!ok) {
      setMessage(
        store.memberError ||
          "กรุณากรอกชื่อ ชื่อผู้ใช้ รหัสผ่านอย่างน้อย 6 ตัวอักษร เลือกสาขา และใช้ชื่อผู้ใช้ที่ยังไม่ซ้ำ"
      )
      return
    }

    setName("")
    setUsername("")
    setPassword("")
    setRole("staff")
    setBranchIds(
      store.activeBranchId
        ? [store.activeBranchId]
        : store.accessibleBranches.slice(0, 1).map((branch) => branch.id)
    )
    setMessage("")
    showAppToast({
      id: "member-create",
      type: "success",
      title: "เพิ่มสมาชิกแล้ว",
      description: name.trim(),
    })
    router.push("/portal/members")
  }

  return (
    <div className="space-y-4">
      <Link
        href="/portal/members"
        className={buttonVariants({
          variant: "ghost",
          className: "h-11 w-fit px-2",
        })}
      >
        <ArrowLeft className="size-4" />
        กลับหน้าสมาชิก
      </Link>

      <Card className="rounded-lg">
        <CardHeader>
          <CardAction>
            <span className="flex size-10 items-center justify-center rounded-lg border border-cyan-200 bg-cyan-50 text-cyan-700">
              <UserPlus className="size-5" />
            </span>
          </CardAction>
          <CardTitle>เพิ่มสมาชิก</CardTitle>
          <CardDescription>
            เชิญสมาชิกใหม่เข้าระบบด้วย role เริ่มต้นและกำหนดสาขาที่เข้าถึง
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form className="space-y-4" onSubmit={handleAddMember}>
            <div className="grid gap-3 md:grid-cols-2">
              <div>
                <Label className="mb-2 block">ชื่อสมาชิก</Label>
                <Input
                  className="h-11"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="เช่น พนักงานหน้าร้าน"
                />
              </div>
              <div>
                <Label className="mb-2 block">ชื่อผู้ใช้</Label>
                <Input
                  className="h-11"
                  value={username}
                  onChange={(event) => setUsername(event.target.value)}
                  placeholder="เช่น staff9"
                  autoComplete="username"
                />
              </div>
              <div>
                <Label className="mb-2 block">รหัสผ่าน</Label>
                <Input
                  type="password"
                  className="h-11"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="อย่างน้อย 6 ตัวอักษร"
                  autoComplete="new-password"
                />
              </div>
              <div>
                <Label className="mb-2 block">สิทธิ์ใช้งาน</Label>
                <RoleSelect
                  value={role}
                  onChange={(nextRole) => {
                    setRole(nextRole)
                    if (nextRole === "owner") {
                      setBranchIds(store.branches.map((branch) => branch.id))
                      return
                    }

                    if (role === "owner") {
                      setBranchIds(
                        store.activeBranchId
                          ? [store.activeBranchId]
                          : store.accessibleBranches
                              .slice(0, 1)
                              .map((branch) => branch.id)
                      )
                    }
                  }}
                />
              </div>
            </div>

            <div>
              <Label className="mb-2 block">สาขาที่เข้าถึง</Label>
              <BranchAccessPicker
                value={branchIds}
                store={store}
                onChange={setBranchIds}
                disabled={!store.canManageMembers}
                forceAll={role === "owner"}
                selectionMode={role === "manager" ? "multiple" : "single"}
              />
            </div>

            {message && (
              <div className="rounded-lg border border-border bg-muted p-3 text-sm text-muted-foreground">
                {message}
              </div>
            )}

            <div className="grid gap-2 sm:grid-cols-2">
              <Button
                type="submit"
                className="h-11"
                disabled={!store.canManageMembers}
              >
                <UserPlus className="size-4" />
                เพิ่มสมาชิก
              </Button>
              <Link
                href="/portal/members"
                className={buttonVariants({
                  variant: "outline",
                  className: "h-11",
                })}
              >
                <Minus className="size-4" />
                ยกเลิก
              </Link>
            </div>
            <p className="text-xs text-muted-foreground">
              รหัสผ่านของสมาชิกใหม่จะถูกเข้ารหัสก่อนบันทึกในฐานข้อมูล
            </p>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}

function MemberEditDialog({
  member,
  store,
  compact = false,
  className,
}: {
  member: Store["members"][number]
  store: Store
  compact?: boolean
  className?: string
}) {
  const [open, setOpen] = useState(false)
  const [name, setName] = useState(member.name)
  const [username, setUsername] = useState(member.username)
  const [password, setPassword] = useState("")
  const [resetPassword, setResetPassword] = useState(false)
  const [permissions, setPermissions] = useState<MemberMenuPermissions>(() =>
    normalizeMemberPermissions(member.role, member.permissions)
  )
  const [message, setMessage] = useState("")

  function openEditor() {
    setName(member.name)
    setUsername(member.username)
    setPassword("")
    setResetPassword(false)
    setPermissions(normalizeMemberPermissions(member.role, member.permissions))
    setMessage("")
    setOpen(true)
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (!store.canManageMembers) {
      setMessage("บัญชีนี้ไม่มีสิทธิ์แก้ไขข้อมูลสมาชิก")
      return
    }

    const nextPassword = resetPassword ? password.trim() : undefined

    if (resetPassword && (!nextPassword || nextPassword.length < 6)) {
      setMessage("กรุณากรอกรหัสผ่านใหม่อย่างน้อย 6 ตัวอักษร")
      return
    }

    const ok = await store.updateMemberProfile(member.id, {
      name,
      username,
      password: nextPassword,
      ...(store.canManageMenuPermissions ? { permissions } : {}),
    })

    if (!ok) {
      setMessage(
        store.memberError ||
          "กรุณาตรวจสอบชื่อสมาชิก ชื่อผู้ใช้ หรือใช้ชื่อผู้ใช้ที่ยังไม่ซ้ำ"
      )
      return
    }

    setMessage("")
    showAppToast({
      id: `member-edit-${member.id}`,
      type: "success",
      title: "อัปเดตข้อมูลสมาชิกแล้ว",
      description: name.trim(),
    })
    setOpen(false)
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <Button
        type="button"
        variant="outline"
        className={cn(
          "h-9",
          compact ? "w-9 px-0" : "px-3",
          className
        )}
        disabled={!store.canManageMembers}
        onClick={openEditor}
      >
        <Pencil className="size-4" />
        {compact ? (
          <span className="sr-only">แก้ไขข้อมูล</span>
        ) : (
          <span>แก้ไขข้อมูล</span>
        )}
      </Button>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>แก้ไขข้อมูลสมาชิก</DialogTitle>
          <DialogDescription>
            ปรับชื่อ ชื่อผู้ใช้ หรือกรอกรหัสผ่านใหม่เพื่อ reset รหัสผ่าน
          </DialogDescription>
        </DialogHeader>
        <form className="space-y-4 px-4 pb-4" onSubmit={handleSubmit}>
          <div>
            <Label className="mb-2 block">ชื่อสมาชิก</Label>
            <Input
              className="h-11"
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </div>
          <div>
            <Label className="mb-2 block">ชื่อผู้ใช้</Label>
            <Input
              className="h-11"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              autoComplete="username"
            />
          </div>
          <div className="rounded-lg border border-border p-3">
            <div className="flex items-center justify-between gap-4">
              <Label className="flex items-center gap-2">
                <KeyRound className="size-4" />
                เปลี่ยนรหัสผ่าน
              </Label>
              <button
                type="button"
                role="switch"
                aria-checked={resetPassword}
                className={cn(
                  "relative h-6 w-11 rounded-full border transition",
                  resetPassword
                    ? "border-sky-600 bg-sky-600"
                    : "border-border bg-muted"
                )}
                onClick={() => {
                  setResetPassword((current) => {
                    if (current) {
                      setPassword("")
                    }

                    return !current
                  })
                }}
              >
                <span
                  className={cn(
                    "absolute top-1/2 size-5 -translate-y-1/2 rounded-full bg-background shadow-sm transition",
                    resetPassword ? "left-5" : "left-0.5"
                  )}
                />
                <span className="sr-only">เปลี่ยนรหัสผ่าน</span>
              </button>
            </div>
            {resetPassword && (
              <div className="mt-3">
                <Label className="mb-2 block">รหัสผ่านใหม่</Label>
                <Input
                  type="password"
                  className="h-11"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="อย่างน้อย 6 ตัวอักษร"
                  autoComplete="new-password"
                />
              </div>
            )}
          </div>

          {store.canManageMenuPermissions && (
            <MemberMenuPermissionEditor
              permissions={permissions}
              onChange={setPermissions}
            />
          )}

          {message && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              {message}
            </div>
          )}

          <div className="grid gap-2 sm:grid-cols-2">
            <Button
              type="submit"
              className="h-11"
              disabled={!store.canManageMembers || store.isMemberSaving}
            >
              {store.isMemberSaving ? (
                <LoaderCircle className="size-4 animate-spin" />
              ) : (
                <Save className="size-4" />
              )}
              บันทึกข้อมูล
            </Button>
            <Button
              type="button"
              variant="outline"
              className="h-11"
              onClick={() => setOpen(false)}
            >
              ยกเลิก
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function MemberMenuPermissionEditor({
  permissions,
  onChange,
}: {
  permissions: MemberMenuPermissions
  onChange: (permissions: MemberMenuPermissions) => void
}) {
  function updatePermission(
    key: MenuPermissionKey,
    patch: Partial<{ view: boolean; edit: boolean }>
  ) {
    const currentPermission = permissions[key] ?? { view: false, edit: false }
    const nextPermission = {
      ...currentPermission,
      ...patch,
    }

    if (!nextPermission.view) {
      nextPermission.edit = false
    }

    if (nextPermission.edit) {
      nextPermission.view = true
    }

    onChange({
      ...permissions,
      [key]: nextPermission,
    })
  }

  return (
    <div className="rounded-lg border border-border p-3">
      <div className="mb-3">
        <Label className="block">สิทธิ์รายเมนู</Label>
        <p className="mt-1 text-xs text-muted-foreground">
          กำหนดการมองเห็นและการเพิ่ม ลบ แก้ไข ในแต่ละเมนู
        </p>
      </div>
      <div className="grid gap-2">
        {menuPermissionKeys.map((key) => {
          const navItem = navItems.find((item) => item.id === key)
          const permission = permissions[key] ?? { view: false, edit: false }
          const Icon = navItem?.icon ?? ShieldCheck

          return (
            <div
              key={key}
              className="rounded-lg border border-border bg-muted/30 p-3"
            >
              <div className="mb-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="font-medium">
                    {navItem?.label ?? key}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {navItem?.description ?? "กำหนดสิทธิ์ใช้งานเมนูนี้"}
                  </div>
                </div>
                <Icon className="size-4 shrink-0 text-sky-700" />
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                <PermissionToggle
                  label="มองเห็น"
                  checked={permission.view}
                  onChange={(checked) => updatePermission(key, { view: checked })}
                />
                <PermissionToggle
                  label={key === "stock-check" ? "บันทึกและปรับยอดคลัง" : "เพิ่ม ลบ แก้ไข"}
                  checked={permission.edit}
                  onChange={(checked) => updatePermission(key, { edit: checked })}
                />
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

function PermissionToggle({
  label,
  checked,
  onChange,
}: {
  label: string
  checked: boolean
  onChange: (checked: boolean) => void
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      className={cn(
        "flex h-10 items-center justify-between gap-3 rounded-lg border px-3 text-left text-sm",
        checked
          ? "border-sky-200 bg-sky-50 text-sky-900"
          : "border-border bg-background text-muted-foreground"
      )}
      onClick={() => onChange(!checked)}
    >
      <span className="font-medium">{label}</span>
      <span
        className={cn(
          "relative h-5 w-9 rounded-full border transition",
          checked ? "border-sky-600 bg-sky-600" : "border-border bg-muted"
        )}
      >
        <span
          className={cn(
            "absolute top-1/2 size-4 -translate-y-1/2 rounded-full bg-background shadow-sm transition",
            checked ? "left-4" : "left-0.5"
          )}
        />
      </span>
    </button>
  )
}

function RoleSelect({
  value,
  onChange,
}: {
  value: MemberRole
  onChange: (value: MemberRole) => void
}) {
  return (
    <Select
      value={value}
      onValueChange={(nextValue) => onChange(String(nextValue) as MemberRole)}
    >
      <SelectTrigger className="h-11 w-full lg:h-9">
        <SelectValue>{(nextValue) => memberRoleLabel(String(nextValue) as MemberRole)}</SelectValue>
      </SelectTrigger>
      <SelectContent align="start">
        {(["owner", "manager", "staff"] as MemberRole[]).map(
          (item) => (
            <SelectItem key={item} value={item} label={memberRoleLabel(item)}>
              {memberRoleLabel(item)}
            </SelectItem>
          )
        )}
      </SelectContent>
    </Select>
  )
}

function StatusSelect({
  value,
  onChange,
}: {
  value: MemberStatus
  onChange: (value: MemberStatus) => void
}) {
  return (
    <Select
      value={value}
      onValueChange={(nextValue) =>
        onChange(String(nextValue) as MemberStatus)
      }
    >
      <SelectTrigger className="h-11 w-full lg:h-9">
        <SelectValue>
          {(nextValue) => memberStatusLabel(String(nextValue) as MemberStatus)}
        </SelectValue>
      </SelectTrigger>
      <SelectContent align="start">
        {(["active", "suspended"] as MemberStatus[]).map((item) => (
          <SelectItem key={item} value={item} label={memberStatusLabel(item)}>
            {memberStatusLabel(item)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

function ReportsView({ store }: { store: Store }) {
  const selectedDateRangeLabel = formatThaiDateRange(store.reportDateRange)
  const [activeReportTab, setActiveReportTab] = useState<
    "purchase" | "usage" | "cashflow"
  >("purchase")

  return (
    <div className="space-y-4 pb-20 sm:space-y-5 sm:pb-0">
      {store.isReportsLoading && (
        <div className="flex min-h-14 items-center gap-3 rounded-lg border border-sky-200 bg-sky-50 px-4 text-sm text-sky-900">
          <LoaderCircle className="size-4 animate-spin" />
          กำลังโหลดรายงานจากฐานข้อมูล
        </div>
      )}

      {store.reportsError && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {store.reportsError}
        </div>
      )}

      <section className="flex flex-col gap-3 rounded-lg border border-border bg-background p-3 sm:flex-row sm:items-center sm:justify-between sm:p-4">
        <div>
          <h2 className="text-base font-semibold">ช่วงวันที่รายงาน</h2>
          <p className="mt-0.5 text-xs text-muted-foreground sm:text-sm">
            เลือกดูสัปดาห์นี้ ช่วงหลายวัน หรือกำหนดวันที่เอง · กำลังแสดง {selectedDateRangeLabel}
          </p>
        </div>
        <div className="w-full sm:w-80">
          <ResponsiveDateRangePicker
            value={store.reportDateRange}
            onChange={store.setReportDateRange}
            disableFuture
          />
        </div>
      </section>

      <section className="grid grid-cols-2 gap-2 sm:gap-3 xl:grid-cols-4">
        {store.reportCashFlowMetrics.map((metric) => (
          <MetricCard
            key={metric.id}
            label={metric.label}
            value={formatMetricValue(metric)}
            helper={metricHelper(metric)}
            icon={BarChart3}
            tone={
              metric.kind === "expense"
                ? "border-amber-200 bg-amber-50 text-amber-800"
                : "border-sky-200 bg-sky-50 text-sky-800"
            }
          />
        ))}
      </section>

      <section className="rounded-lg border border-border bg-background p-3 sm:p-5">
        <Tabs
          value={activeReportTab}
          onValueChange={(value) => {
            if (
              value === "purchase" ||
              value === "usage" ||
              value === "cashflow"
            ) {
              setActiveReportTab(value)
            }
          }}
          className="gap-3 sm:gap-5"
        >
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-base font-semibold sm:text-lg">รายงาน / การใช้งาน</h2>
              <p className="text-xs text-muted-foreground sm:text-sm">
                {store.reportBranchSummary.helper}
              </p>
            </div>
            <TabsList className="h-10 w-full sm:h-11 sm:w-fit" variant="default">
              <TabsTrigger value="purchase" className="h-8 px-3 sm:h-9">
                ยอดซื้อ
              </TabsTrigger>
              <TabsTrigger value="usage" className="h-8 px-3 sm:h-9">
                ของใช้ไป
              </TabsTrigger>
              {isCashFlowReportTabEnabled && (
                <TabsTrigger value="cashflow" className="h-8 px-3 sm:h-9">
                  เงินสด
                </TabsTrigger>
              )}
            </TabsList>
          </div>

          <TabsContent value="purchase">
            {activeReportTab === "purchase" && (
              <BranchReportBarSeries
                data={store.reportBranchPurchaseSeries}
                label="ยอดซื้อรวมต่อโรงเรียน"
                emptyMessage={`ไม่มียอดซื้อในช่วง ${selectedDateRangeLabel}`}
              />
            )}
          </TabsContent>
          <TabsContent value="usage">
            {activeReportTab === "usage" && (
              <div>
                <UsageReasonReport
                  totals={store.reportUsageReasonTotals}
                  dailyTotals={store.reportDailyUsageReasonTotals}
                  selectedDateRangeLabel={selectedDateRangeLabel}
                  branches={store.accessibleBranches.map((branch) => ({
                    id: branch.id,
                    name: branch.name,
                  }))}
                />
                <div className="mt-5 border-t border-border pt-2 sm:mt-6 sm:pt-3">
                  <BranchReportBarSeries
                    data={store.reportBranchStockOutSeries}
                    label="มูลค่าของออกรวมต่อโรงเรียน (รวมการปรุงอาหาร)"
                    emptyMessage={`ไม่มีข้อมูลของออกในช่วง ${selectedDateRangeLabel}`}
                  />
                </div>
              </div>
            )}
          </TabsContent>
          {isCashFlowReportTabEnabled && (
            <TabsContent value="cashflow">
              {activeReportTab === "cashflow" && (
                <CashFlowList metrics={store.reportCashFlowMetrics} />
              )}
            </TabsContent>
          )}
        </Tabs>
      </section>
    </div>
  )
}

const usageReasonChartConfig = {
  total: {
    label: "มูลค่า",
    color: "var(--chart-3)",
  },
} satisfies ChartConfig

function usageReasonDayLabel(date: string) {
  return new Intl.DateTimeFormat("th-TH", {
    day: "numeric",
    month: "short",
  }).format(new Date(`${date}T08:00:00+07:00`))
}

function UsageReasonReport({
  totals,
  dailyTotals,
  selectedDateRangeLabel,
  branches,
}: {
  totals: Store["reportUsageReasonTotals"]
  dailyTotals: Store["reportDailyUsageReasonTotals"]
  selectedDateRangeLabel: string
  branches: Array<{ id: string; name: string }>
}) {
  const [selectedReason, setSelectedReason] = useState<string | null>(null)
  const [selectedBranchId, setSelectedBranchId] = useState("all")
  const effectiveSelectedBranchId =
    selectedBranchId !== "all" &&
    branches.some((branch) => branch.id === selectedBranchId)
      ? selectedBranchId
      : "all"
  const selectedBranch = branches.find(
    (branch) => branch.id === effectiveSelectedBranchId
  )
  const schoolScopeLabel = selectedBranch?.name ?? "ทุกโรงเรียน"
  const reasonTotalsByReason = new Map(
    totals.map((item) => [
      item.reason,
      effectiveSelectedBranchId === "all"
        ? { ...item }
        : { reason: item.reason, total: 0, groupCount: 0 },
    ])
  )

  if (effectiveSelectedBranchId !== "all") {
    for (const item of dailyTotals) {
      if (item.branchId !== effectiveSelectedBranchId) {
        continue
      }

      const current = reasonTotalsByReason.get(item.reason) ?? {
        reason: item.reason,
        total: 0,
        groupCount: 0,
      }
      current.total += item.total
      current.groupCount += item.groupCount
      reasonTotalsByReason.set(item.reason, current)
    }
  }

  const scopedTotals = Array.from(reasonTotalsByReason.values()).sort(
    (first, second) =>
      second.total - first.total ||
      first.reason.localeCompare(second.reason, "th")
  )
  const effectiveSelectedReason =
    selectedReason &&
    scopedTotals.some((item) => item.reason === selectedReason)
      ? selectedReason
      : null

  const totalValue = scopedTotals.reduce((sum, item) => sum + item.total, 0)
  const totalGroupCount = scopedTotals.reduce(
    (sum, item) => sum + item.groupCount,
    0
  )
  const selectedSummary = effectiveSelectedReason
    ? scopedTotals.find((item) => item.reason === effectiveSelectedReason)
    : null
  const selectedValue = selectedSummary?.total ?? totalValue
  const selectedGroupCount = selectedSummary?.groupCount ?? totalGroupCount
  const dailyByDate = new Map<
    string,
    { date: string; label: string; total: number; groupCount: number }
  >()

  for (const item of dailyTotals) {
    if (
      (effectiveSelectedBranchId !== "all" &&
        item.branchId !== effectiveSelectedBranchId) ||
      (effectiveSelectedReason && item.reason !== effectiveSelectedReason)
    ) {
      continue
    }

    const current = dailyByDate.get(item.date) ?? {
      date: item.date,
      label: usageReasonDayLabel(item.date),
      total: 0,
      groupCount: 0,
    }
    current.total += item.total
    current.groupCount += item.groupCount
    dailyByDate.set(item.date, current)
  }

  const chartData = Array.from(dailyByDate.values()).sort((first, second) =>
    first.date.localeCompare(second.date)
  )
  const minChartWidth = Math.max(420, chartData.length * 58)
  const selectedLabel = effectiveSelectedReason ?? "ทุกเหตุผล"
  const hasChartData = chartData.some((item) => item.total > 0)

  return (
    <div className="mt-3 sm:mt-5">
      <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h3 className="text-sm font-semibold sm:text-base">
            ยอดรวมตามเหตุผลการใช้งาน
          </h3>
          <p className="mt-0.5 text-xs text-muted-foreground sm:text-sm">
            เลือกโรงเรียนและเหตุผลเพื่อดูมูลค่ากับจำนวนรอบในช่วง{" "}
            {selectedDateRangeLabel}
          </p>
        </div>
        <div className="w-full sm:w-72">
          <Label className="mb-1.5 block text-xs font-medium text-muted-foreground">
            โรงเรียน
          </Label>
          <Select
            value={effectiveSelectedBranchId}
            onValueChange={(value) => setSelectedBranchId(value ?? "all")}
          >
            <SelectTrigger
              className="h-10 w-full bg-background"
              aria-label="เลือกโรงเรียนสำหรับรายงานตามเหตุผล"
            >
              <Building2 className="size-4 shrink-0 text-sky-700" />
              <SelectValue>
                {(value) =>
                  value === "all"
                    ? `ทุกโรงเรียน (${branches.length})`
                    : branches.find((branch) => branch.id === value)?.name ??
                      "เลือกโรงเรียน"
                }
              </SelectValue>
            </SelectTrigger>
            <SelectContent align="end">
              <SelectItem value="all">ทุกโรงเรียน ({branches.length})</SelectItem>
              {branches.map((branch) => (
                <SelectItem key={branch.id} value={branch.id}>
                  {branch.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid gap-3 lg:grid-cols-[minmax(15rem,0.8fr)_minmax(0,1.5fr)] lg:items-stretch">
        <div className="overflow-hidden rounded-lg border border-border bg-background">
          <div className="border-b border-border bg-muted/40 px-3 py-2.5 sm:px-4">
            <p className="text-sm font-semibold">เหตุผลการใช้งาน</p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {schoolScopeLabel} · เรียงตามมูลค่าจากมากไปน้อย
            </p>
          </div>

          <div
            className="max-h-80 divide-y divide-border overflow-y-auto"
            aria-label="เลือกเหตุผลสำหรับกราฟแนวโน้ม"
          >
            <UsageReasonSummaryButton
              label="ทุกเหตุผล"
              total={totalValue}
              groupCount={totalGroupCount}
              selected={effectiveSelectedReason === null}
              onSelect={() => setSelectedReason(null)}
            />
            {scopedTotals.map((item) => (
              <UsageReasonSummaryButton
                key={item.reason}
                label={item.reason}
                total={item.total}
                groupCount={item.groupCount}
                selected={effectiveSelectedReason === item.reason}
                onSelect={() => setSelectedReason(item.reason)}
              />
            ))}
          </div>
        </div>

        <div className="min-w-0 rounded-lg border border-border bg-muted/20 p-3 sm:p-4">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between sm:gap-3">
            <div>
              <p className="text-sm font-semibold">แนวโน้มรายวัน · {selectedLabel}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {schoolScopeLabel} · {selectedGroupCount.toLocaleString("th-TH")} รอบ
                ในช่วงที่เลือก
              </p>
            </div>
            <p className="shrink-0 text-base font-semibold tabular-nums text-primary">
              {formatCurrency(selectedValue)}
            </p>
          </div>

          {hasChartData ? (
            <div className="mt-3 overflow-x-auto">
              <ChartContainer
                config={usageReasonChartConfig}
                className="h-56 min-h-56 w-full sm:h-64"
                style={{ minWidth: `${minChartWidth}px` }}
              >
                <BarChart
                  accessibilityLayer
                  data={chartData}
                  margin={{ top: 8, right: 10, bottom: 2, left: 2 }}
                  barCategoryGap="28%"
                >
                  <CartesianGrid vertical={false} strokeDasharray="3 3" />
                  <XAxis
                    dataKey="label"
                    tickLine={false}
                    axisLine={false}
                    tickMargin={9}
                    interval={0}
                    fontSize={12}
                  />
                  <YAxis
                    tickLine={false}
                    axisLine={false}
                    tickMargin={7}
                    width={52}
                    fontSize={12}
                    tickFormatter={(value) =>
                      `฿${formatCompactCurrency(Number(value))}`
                    }
                  />
                  <ChartTooltip
                    cursor={false}
                    content={
                      <ChartTooltipContent
                        valueFormatter={(value) => formatCurrency(value)}
                      />
                    }
                  />
                  <Bar
                    dataKey="total"
                    fill="var(--color-total)"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={38}
                  />
                </BarChart>
              </ChartContainer>
            </div>
          ) : (
            <div className="mt-3 flex min-h-56 items-center justify-center rounded-lg border border-dashed border-border bg-background px-4 text-center text-sm text-muted-foreground sm:min-h-64">
              ไม่พบมูลค่าการใช้งานสำหรับ “{selectedLabel}” ในช่วง{" "}
              {selectedDateRangeLabel} ของ {schoolScopeLabel}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function UsageReasonSummaryButton({
  label,
  total,
  groupCount,
  selected,
  onSelect,
}: {
  label: string
  total: number
  groupCount: number
  selected: boolean
  onSelect: () => void
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={cn(
        "flex min-h-14 w-full items-center justify-between gap-3 px-3 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:px-4",
        selected
          ? "bg-sky-50 text-sky-950"
          : "bg-background hover:bg-muted/50 active:bg-muted"
      )}
      onClick={onSelect}
    >
      <span className="flex min-w-0 items-center gap-2.5">
        <span
          className={cn(
            "size-2.5 shrink-0 rounded-full",
            selected ? "bg-primary" : "bg-border"
          )}
          aria-hidden="true"
        />
        <span className="min-w-0">
          <span className="block break-words text-sm font-medium">{label}</span>
          <span className="block text-xs text-muted-foreground">
            {groupCount.toLocaleString("th-TH")} รอบ
          </span>
        </span>
      </span>
      <span className="shrink-0 text-sm font-semibold tabular-nums">
        {formatCurrency(total)}
      </span>
    </button>
  )
}

const branchChartColors = [
  "var(--chart-1, #e08600)",
  "var(--chart-2, #17a478)",
  "var(--chart-3, #0085b6)",
  "var(--chart-4, #d15b60)",
  "var(--chart-5, #915dc5)",
  "var(--chart-6, #009e9e)",
  "var(--chart-7, #c35c9b)",
  "var(--chart-8, #85a73b)",
]

function BranchReportBarSeries({
  data,
  label,
  emptyMessage,
}: {
  data: Store["reportBranchPurchaseSeries"]
  label: string
  emptyMessage: string
}) {
  const chartConfig = {
    total: {
      label: "มูลค่า",
      color: "var(--chart-3)",
    },
  } satisfies ChartConfig
  const chartData = data.map((item, index) => ({
    ...item,
    label: item.branchName.replace(/^โรงเรียน\s*/, "") || item.branchName,
    fill: branchChartColors[index % branchChartColors.length],
  }))
  const minChartWidth = Math.max(520, data.length * 132)
  const hasReportData = data.some((item) => Math.abs(item.total) > 0)

  if (data.length === 0 || !hasReportData) {
    return (
      <div className="mt-3 rounded-lg border border-dashed border-border p-4 text-center text-sm text-muted-foreground sm:mt-5 sm:p-6">
        {emptyMessage}
      </div>
    )
  }

  return (
    <div className="mt-3 sm:mt-5">
      <div className="mb-3 sm:mb-4">
        <p className="text-sm font-semibold">{label}</p>
        <p className="mt-0.5 text-xs text-muted-foreground">
          รวมยอดทั้งช่วงที่เลือก โรงเรียนละ 1 แท่ง
        </p>
      </div>

      <div className="overflow-x-auto rounded-lg border border-border bg-muted/30 p-2 sm:p-3">
        <ChartContainer
          config={chartConfig}
          className="h-60 min-h-60 w-full sm:h-72"
          style={{ minWidth: `${minChartWidth}px` }}
        >
          <BarChart
            accessibilityLayer
            data={chartData}
            margin={{ top: 10, right: 12, bottom: 4, left: 4 }}
            barCategoryGap="30%"
          >
            <CartesianGrid vertical={false} strokeDasharray="3 3" />
            <XAxis
              dataKey="label"
              tickLine={false}
              axisLine={false}
              tickMargin={10}
              interval={0}
              fontSize={12}
            />
            <YAxis
              tickLine={false}
              axisLine={false}
              tickMargin={8}
              width={54}
              fontSize={12}
              tickFormatter={(value) => `฿${formatCompactCurrency(Number(value))}`}
            />
            <ChartTooltip
              cursor={false}
              content={
                <ChartTooltipContent
                  labelFormatter={(_, payload) =>
                    String(payload[0]?.payload?.branchName ?? "")
                  }
                  valueFormatter={(value) => formatCurrency(value)}
                />
              }
            />
            <Bar
              dataKey="total"
              fill="var(--color-total)"
              radius={[4, 4, 0, 0]}
              maxBarSize={48}
            >
              {chartData.map((item) => (
                <Cell key={item.branchId} fill={item.fill} />
              ))}
            </Bar>
          </BarChart>
        </ChartContainer>
      </div>
    </div>
  )
}

function CashFlowList({
  metrics,
}: {
  metrics: Store["reportCashFlowMetrics"]
}) {
  return (
    <div className="mt-3 grid gap-2 sm:mt-5 md:grid-cols-2">
      {metrics.map((metric) => (
        <div
          key={metric.id}
          className="rounded-lg border border-border p-3 sm:p-4"
        >
          <div className="mb-1.5 flex items-start justify-between gap-3 sm:mb-3">
            <p className="text-sm font-semibold leading-snug sm:text-base">
              {metric.label}
            </p>
            <Badge variant="secondary" className="h-6 shrink-0">
              {metric.kind}
            </Badge>
          </div>
          <p className="text-xl font-bold leading-tight sm:text-2xl">
            {formatMetricValue(metric)}
          </p>
          <p className="mt-1 text-xs leading-snug text-muted-foreground sm:text-sm">
            {metricHelper(metric)}
          </p>
        </div>
      ))}
    </div>
  )
}
