"use client"

import { apiClearStock, apiSaveStockCheck } from "@/lib/easyreceipt-api"
import { refreshPurchaseCosts } from "@/lib/purchase-cost"
import type { StockCheckSaveInput } from "@/lib/stock-check"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import {
  type Branch,
  type CashFlowMetric,
  type Ingredient,
  type InventoryItem,
  type ManagedBranch,
  type Member,
  type MemberMenuPermissions,
  type MemberRole,
  type MemberStatus,
  type PurchaseItem,
  type StoredPurchaseReceiptImage,
  type Recipe,
  type ViewId,
  memberCanEditMenu,
  memberCanViewMenu,
  normalizeMemberPermissions,
} from "@/lib/easyreceipt-data"
import {
  apiAddMember,
  apiCookBranchRecipePlan,
  apiCreateBranch,
  apiCreateBranchIngredientFromPurchase,
  apiCreateBranchPurchaseBatch,
  apiCreateBranchUsageBatch,
  apiCreateBranchStockOut,
  apiCreateBranchRecipe,
  apiDeactivateBranch,
  apiDeleteBranchInventoryItem,
  apiDeleteBranchPurchase,
  apiDeleteBranchPurchaseDraft,
  apiDeleteBranchPurchaseDraftItem,
  apiDeleteBranchRecipe,
  apiDeleteBranchUsageBatch,
  apiGetBranchDashboard,
  apiGetBranches,
  apiGetManagedBranches,
  apiGetBranchInventory,
  apiGetBranchInventoryMovements,
  apiGetBranchPurchases,
  apiGetBranchRecipes,
  apiGetBranchUsageReasons,
  apiGetCurrentMember,
  apiGetMembers,
  apiGetNotifications,
  apiGetReportSummary,
  apiLogin,
  apiLogout,
  apiPinBranchRecipe,
  apiRestoreBranch,
  apiImportBranchPurchaseText,
  apiImportBranchUsageText,
  apiScanBranchPurchase,
  apiScanBranchUsage,
  apiUploadBranchPurchaseReceiptImage,
  apiUploadBranchUsageReceiptImage,
  apiUnpinBranchRecipe,
  apiUpdateBranch,
  apiUpdateBranchBudget,
  apiUpdateBranchInventory,
  apiUpdateBranchPurchaseDraft,
  apiUpdateBranchRecipe,
  apiUpdateMember,
  type AddMemberApiInput,
  type CreateBranchApiInput,
  type DashboardSummary,
  type NormalizedInventoryRow,
  type NormalizedInventorySnapshot,
  type NormalizedRecipePlan,
  type NormalizedRecipeSnapshot,
  type NormalizedStockMovement,
  type PurchaseScanImageInput,
  type PurchaseTextImportMode,
  type SystemNotification,
  type ReportSummary,
  type StockOutApiInput,
  type UsageBatchApiInput,
  type UsageTextImportMode,
  type UpdateInventoryApiInput,
  type UpdateBranchApiInput,
  type UpdateMemberApiInput,
} from "@/lib/easyreceipt-api"
import { uniquePurchaseBillName } from "@/lib/purchase-scan"
import {
  aggregateBranchReportTotals,
  type BranchReportTotalItem,
} from "@/lib/reporting"

export type StockStatus = "ok" | "watch" | "low"

export type InventoryRow = InventoryItem & {
  ingredient: Ingredient
  incoming: number
  projected: number
  available: number
  suggestedPurchaseQuantity: number
  status: StockStatus
  stockPercent: number
}

export type RecipeImpact = Recipe & {
  cost: number
  revenue: number
  margin: number
  canProduce: boolean
  isCooked: boolean
  isPinned: boolean
  missingNames: string[]
}

export type PurchaseSeriesItem = {
  label: string
  total: number
}

export type BranchReportSeriesItem = BranchReportTotalItem

export type MemberFormInput = {
  name: string
  username: string
  password: string
  role: MemberRole
  branchIds: string[]
}

export type MemberProfileInput = {
  name: string
  username: string
  password?: string
  permissions?: MemberMenuPermissions
}

export type RecipeFormInput = Omit<Recipe, "id">

export type NewIngredientFromPurchaseInput = {
  name: string
  unit: string
  unitPrice: number
  supplier?: string
}

export type UsageDraftItem = {
  id: string
  ingredientId: string
  draftIngredientName?: string
  suggestedIngredientIds?: string[]
  importWarnings?: string[]
  quantity: number
  batchId?: string
  batchName?: string
  reason?: string
  receiptImage?: PurchaseScanImageInput
  storedReceiptImage?: StoredPurchaseReceiptImage
}

type UsageDraftGroup = {
  batchId: string
  name: string
  reason: string
  items: UsageBatchApiInput["groups"][number]["items"]
  receiptImage?: PurchaseScanImageInput
  storedReceiptImage?: StoredPurchaseReceiptImage
}

export type InventoryEditInput = {
  ingredientId: string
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

export type StockOutInput = StockOutApiInput
export type UsageBatchInput = UsageBatchApiInput

type ActionResult = {
  ok: boolean
  error?: string
}

export type PurchaseBudgetStatus = {
  budget: number | null
  used: number
  draft: number
  projected: number
  remaining: number | null
  isLimited: boolean
  isOverBudget: boolean
}

export type BranchWorkspace = {
  branchId: string
  ingredients: Ingredient[]
  inventoryItems: InventoryItem[]
  recipes: Recipe[]
  pinnedRecipeIds: Set<string>
  cookedRecipeIds: Set<string>
  recipePlanByRecipeId: Record<string, NormalizedRecipePlan>
  purchaseDate: Date
  purchaseItems: PurchaseItem[]
  editingPurchaseDraftId: string | null
  usageDate: Date
  usageItems: UsageDraftItem[]
  usageFormDraftSavedSignature: string | null
  purchaseOrderDraftItems: PurchaseItem[]
  purchaseOrderDraftSavedAt: string | null
}

export type BranchReportSummary = {
  branchCount: number
  branchNames: string[]
  helper: string
}

const sessionMemberKey = "easyreceipt.memberId"
const sessionBranchKey = "easyreceipt.branchId"
const formDraftStoragePrefix = "easyreceipt.form-draft.v1"
const authSessionQueryKey = ["easyreceipt", "auth", "me"] as const
const branchesQueryKey = ["easyreceipt", "branches"] as const
const managedBranchesQueryKey = ["easyreceipt", "branches", "manage"] as const
const membersQueryKey = (memberId: string) =>
  ["easyreceipt", "members", memberId] as const
const reportsQueryKey = ["easyreceipt", "reports", "summary"] as const
const reportSummaryQueryKey = (fromDateKey: string, toDateKey: string) =>
  [...reportsQueryKey, fromDateKey, toDateKey] as const
const dashboardQueryKey = (branchId: string) =>
  ["easyreceipt", "dashboard", branchId] as const
const inventoryQueryKey = (branchId: string) =>
  ["easyreceipt", "inventory", branchId] as const
const notificationsQueryKey = (branchId: string) =>
  ["easyreceipt", "notifications", branchId] as const
const usageMovementsQueryKey = (branchId: string, dateKey: string) =>
  ["easyreceipt", "inventory", "usage", branchId, dateKey] as const
const usageReasonsQueryKey = (branchId: string) =>
  ["easyreceipt", "inventory", "usage-reasons", branchId] as const
const purchasesQueryKey = (branchId: string, dateKey: string) =>
  ["easyreceipt", "purchases", branchId, dateKey] as const
const recipesQueryKey = (branchId: string) =>
  ["easyreceipt", "recipes", branchId] as const
const activeMemberLabel = "กำลังใช้งาน"

const emptyDashboard: DashboardSummary = {
  purchaseTotal: 0,
  cookingCount: 0,
  stockNeedCount: 0,
  stockNeeds: [],
}

const emptyReport: ReportSummary = {
  branchCount: 0,
  branchNames: [],
  purchaseTotal: 0,
  stockOutTotal: 0,
  cookingCount: 0,
  stockMovementCount: 0,
  dailyPurchases: [],
  dailyStockOuts: [],
  usageReasonTotals: [],
  dailyUsageReasonTotals: [],
}

function readSessionValue(key: string) {
  if (typeof window === "undefined") {
    return null
  }

  try {
    return window.sessionStorage.getItem(key)
  } catch {
    return null
  }
}

function saveSessionValue(key: string, value: string) {
  if (typeof window === "undefined") {
    return
  }

  try {
    window.sessionStorage.setItem(key, value)
  } catch {
    // Session persistence is best-effort for this local prototype.
  }
}

function clearSessionValue(key: string) {
  if (typeof window === "undefined") {
    return
  }

  try {
    window.sessionStorage.removeItem(key)
  } catch {
    // Session persistence is best-effort for this local prototype.
  }
}

type PersistedFormDraft = {
  version: 1
  purchaseDate: string
  purchaseItems: PurchaseItem[]
  editingPurchaseDraftId?: string | null
  usageDate: string
  usageItems: UsageDraftItem[]
  usageSavedSignature?: string | null
  savedAt: string
}

function formDraftStorageKey(memberId: string, branchId: string) {
  return `${formDraftStoragePrefix}:${memberId}:${branchId}`
}

function draftDate(value: unknown) {
  if (typeof value !== "string") {
    return null
  }

  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

function readFormDraft(memberId: string, branchId: string) {
  if (typeof window === "undefined" || !memberId || !branchId) {
    return null
  }

  try {
    const rawDraft = window.localStorage.getItem(
      formDraftStorageKey(memberId, branchId)
    )

    if (!rawDraft) {
      return null
    }

    const draft = JSON.parse(rawDraft) as Partial<PersistedFormDraft>
    const purchaseDate = draftDate(draft.purchaseDate)
    const usageDate = draftDate(draft.usageDate)

    if (
      draft.version !== 1 ||
      !purchaseDate ||
      !usageDate ||
      !Array.isArray(draft.purchaseItems) ||
      !Array.isArray(draft.usageItems)
    ) {
      return null
    }

    return {
      purchaseDate,
      purchaseItems: draft.purchaseItems,
      editingPurchaseDraftId:
        typeof draft.editingPurchaseDraftId === "string"
          ? draft.editingPurchaseDraftId
          : null,
      usageDate,
      usageItems: draft.usageItems,
      usageSavedSignature:
        typeof draft.usageSavedSignature === "string"
          ? draft.usageSavedSignature
          : null,
    }
  } catch {
    return null
  }
}

function storablePurchaseItems(items: PurchaseItem[]) {
  return items.map((item) => {
    const storableItem = { ...item }
    delete storableItem.receiptImage
    delete storableItem.suggestedIngredientIds
    delete storableItem.importWarnings
    return storableItem
  })
}

function storableUsageItems(items: UsageDraftItem[]) {
  return items.map((item) => {
    const storableItem = { ...item }
    delete storableItem.receiptImage
    delete storableItem.suggestedIngredientIds
    delete storableItem.importWarnings
    return storableItem
  })
}

function usageFormDraftSignature(workspace: BranchWorkspace) {
  return JSON.stringify({
    date: workspace.usageDate.toISOString(),
    items: storableUsageItems(workspace.usageItems),
  })
}

function persistFormDraft(memberId: string, workspace: BranchWorkspace) {
  if (typeof window === "undefined" || !memberId || !workspace.branchId) {
    return false
  }

  const storageKey = formDraftStorageKey(memberId, workspace.branchId)

  try {
    if (
      workspace.purchaseItems.length === 0 &&
      workspace.usageItems.length === 0
    ) {
      window.localStorage.removeItem(storageKey)
      return true
    }

    const draft: PersistedFormDraft = {
      version: 1,
      purchaseDate: workspace.purchaseDate.toISOString(),
      purchaseItems: storablePurchaseItems(workspace.purchaseItems),
      editingPurchaseDraftId: workspace.editingPurchaseDraftId,
      usageDate: workspace.usageDate.toISOString(),
      usageItems: storableUsageItems(workspace.usageItems),
      usageSavedSignature: workspace.usageFormDraftSavedSignature,
      savedAt: new Date().toISOString(),
    }
    window.localStorage.setItem(storageKey, JSON.stringify(draft))
    return true
  } catch {
    return false
  }
}

function saveMemberSession(memberId: string) {
  saveSessionValue(sessionMemberKey, memberId)
}

function clearMemberSession() {
  clearSessionValue(sessionMemberKey)
}

function readBranchSession() {
  return readSessionValue(sessionBranchKey)
}

function saveBranchSession(branchId: string) {
  saveSessionValue(sessionBranchKey, branchId)
}

function clearBranchSession() {
  clearSessionValue(sessionBranchKey)
}

function purchaseItemTotal(item: PurchaseItem) {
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

function purchaseTotal(items: PurchaseItem[]) {
  return items.reduce((total, item) => total + purchaseItemTotal(item), 0)
}

function groupPurchaseItemsByBill(items: PurchaseItem[]) {
  const bills = new Map<
    string,
    {
      name: string
      items: PurchaseItem[]
      receiptImage?: PurchaseScanImageInput
      storedReceiptImage?: StoredPurchaseReceiptImage
    }
  >()

  for (const item of items) {
    const billName = item.billName?.trim() ?? ""

    if (!billName || !item.ingredientId || item.quantity <= 0) {
      continue
    }

    const bill = bills.get(billName)

    if (bill) {
      bill.items.push(item)
      bill.receiptImage ??= item.receiptImage
      bill.storedReceiptImage ??= item.storedReceiptImage
    } else {
      bills.set(billName, {
        name: billName,
        items: [item],
        receiptImage: item.receiptImage,
        storedReceiptImage: item.storedReceiptImage,
      })
    }
  }

  return Array.from(bills.values())
}

function stockStatus(item: InventoryItem) {
  if (item.onHand < item.reorderPoint || item.onHand < item.reserved) {
    return "low" as const
  }

  return "ok" as const
}

function dayLabel(date: string) {
  return new Intl.DateTimeFormat("th-TH", {
    day: "2-digit",
    month: "short",
  }).format(new Date(`${date}T08:00:00+07:00`))
}

function bangkokDateKey(date: Date) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Bangkok",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date)
  const year = parts.find((part) => part.type === "year")?.value ?? "1970"
  const month = parts.find((part) => part.type === "month")?.value ?? "01"
  const day = parts.find((part) => part.type === "day")?.value ?? "01"

  return `${year}-${month}-${day}`
}

function calendarDateKey(date: Date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, "0")
  const day = String(date.getDate()).padStart(2, "0")

  return `${year}-${month}-${day}`
}

function purchaseTimestampForSelectedDate(date: Date) {
  const now = new Date()
  const timestamp = new Date(date)

  timestamp.setHours(
    now.getHours(),
    now.getMinutes(),
    now.getSeconds(),
    now.getMilliseconds()
  )

  return timestamp
}

function normalizeLookup(value: string) {
  return value.trim().toLocaleLowerCase("th-TH")
}

function roundQuantity(value: number) {
  return Math.round(value * 100) / 100
}

function roundMoney(value: number) {
  return Math.round(value * 100) / 100
}

function createEmptyBranchWorkspace(branchId: string): BranchWorkspace {
  return {
    branchId,
    ingredients: [],
    inventoryItems: [],
    recipes: [],
    pinnedRecipeIds: new Set(),
    cookedRecipeIds: new Set(),
    recipePlanByRecipeId: {},
    purchaseDate: new Date(),
    purchaseItems: [],
    editingPurchaseDraftId: null,
    usageDate: new Date(),
    usageItems: [],
    usageFormDraftSavedSignature: null,
    purchaseOrderDraftItems: [],
    purchaseOrderDraftSavedAt: null,
  }
}

function createBranchWorkspace(memberId: string, branchId: string) {
  const workspace = createEmptyBranchWorkspace(branchId)
  const draft = readFormDraft(memberId, branchId)

  return draft
    ? {
        ...workspace,
        purchaseDate: draft.purchaseDate,
        purchaseItems: draft.purchaseItems,
        editingPurchaseDraftId: draft.editingPurchaseDraftId,
        usageDate: draft.usageDate,
        usageItems: draft.usageItems,
        usageFormDraftSavedSignature: draft.usageSavedSignature,
      }
    : workspace
}

function mergeInventorySnapshot(
  workspace: BranchWorkspace,
  snapshot: NormalizedInventorySnapshot
) {
  return {
    ...workspace,
    ingredients: snapshot.ingredients,
    purchaseItems: refreshPurchaseCosts(workspace.purchaseItems, snapshot.inventoryItems),
    inventoryItems: snapshot.inventoryItems,
  }
}

function mergeInventoryRow(
  workspace: BranchWorkspace,
  row: NormalizedInventoryRow
) {
  const hasIngredient = workspace.ingredients.some(
    (ingredient) => ingredient.id === row.ingredient.id
  )
  const hasInventoryItem = workspace.inventoryItems.some(
    (item) => item.ingredientId === row.inventoryItem.ingredientId
  )

  return {
    ...workspace,
    purchaseItems: refreshPurchaseCosts(workspace.purchaseItems, [row.inventoryItem]),
    ingredients: hasIngredient
      ? workspace.ingredients.map((ingredient) =>
          ingredient.id === row.ingredient.id ? row.ingredient : ingredient
        )
      : [...workspace.ingredients, row.ingredient],
    inventoryItems: hasInventoryItem
      ? workspace.inventoryItems.map((item) =>
          item.ingredientId === row.inventoryItem.ingredientId
            ? row.inventoryItem
            : item
        )
      : [...workspace.inventoryItems, row.inventoryItem],
  }
}

function mergeRecipeSnapshot(
  workspace: BranchWorkspace,
  snapshot: NormalizedRecipeSnapshot
) {
  return {
    ...workspace,
    recipes: snapshot.recipes,
    pinnedRecipeIds: new Set(snapshot.pinnedRecipeIds),
    cookedRecipeIds: new Set(snapshot.cookedRecipeIds),
    recipePlanByRecipeId: snapshot.recipePlanByRecipeId,
  }
}

function errorMessage(error: unknown, fallback: string) {
  return error instanceof Error && error.message ? error.message : fallback
}

function normalizeRecipeInput(input: RecipeFormInput) {
  const ingredients = input.ingredients.filter((item) => item.quantity > 0)

  if (!input.name.trim() || ingredients.length === 0) {
    return null
  }

  return {
    name: input.name.trim(),
    menuCategory: input.menuCategory.trim() || "เมนูทั่วไป",
    yield: Math.max(Math.round(input.yield), 1),
    pricePerServing: Math.max(input.pricePerServing, 0),
    ingredients,
  }
}

function getMemberBranchIds(member: Member | null) {
  if (!member) {
    return []
  }

  const branchIds = member.branchIds.filter(Boolean)

  if (branchIds.length > 0) {
    if (member.role === "staff") {
      return branchIds.slice(0, 1)
    }

    return branchIds
  }

  return member.primaryBranchId ? [member.primaryBranchId] : []
}

function preferredBranchId(member: Member, requestedBranchId?: string | null) {
  const accessibleBranchIds = getMemberBranchIds(member)

  if (requestedBranchId && accessibleBranchIds.includes(requestedBranchId)) {
    return requestedBranchId
  }

  if (accessibleBranchIds.includes(member.primaryBranchId)) {
    return member.primaryBranchId
  }

  return accessibleBranchIds[0] ?? ""
}

function buildReportMetrics(
  report: Pick<ReportSummary, "purchaseTotal" | "cookingCount" | "stockMovementCount">
) {
  return [
    {
      id: "purchase-total",
      label: "ยอดซื้อรวม",
      value: report.purchaseTotal,
      delta: 0,
      kind: "expense",
    },
    {
      id: "stock-movement-count",
      label: "ความเคลื่อนไหวสต็อก",
      value: report.stockMovementCount,
      delta: 0,
      kind: "cash",
    },
  ] satisfies CashFlowMetric[]
}

export function useEasyReceiptStore(routeActiveView?: ViewId) {
  const queryClient = useQueryClient()
  const [activeView, setActiveView] = useState<ViewId>("dashboard")
  const [reportDateRangeKeys, setReportDateRangeKeys] = useState(() => {
    const today = bangkokDateKey(new Date())

    return { from: today, to: today }
  })
  const effectiveActiveView = routeActiveView ?? activeView
  const [currentMember, setCurrentMember] = useState<Member | null>(null)
  const [isAuthReady, setIsAuthReady] = useState(false)
  const [branches, setBranches] = useState<Branch[]>([])
  const [members, setMembers] = useState<Member[]>([])
  const [activeBranchId, setActiveBranchId] = useState("")
  const [branchWorkspaces, setBranchWorkspaces] = useState<
    Record<string, BranchWorkspace>
  >({})
  const [inventoryMutationError, setInventoryMutationError] = useState("")
  const [purchaseMutationError, setPurchaseMutationError] = useState("")
  const [purchaseScanError, setPurchaseScanError] = useState("")
  const [purchaseTextImportError, setPurchaseTextImportError] = useState("")
  const [usageScanError, setUsageScanError] = useState("")
  const [usageTextImportError, setUsageTextImportError] = useState("")
  const [recipeMutationError, setRecipeMutationError] = useState("")
  const [memberMutationError, setMemberMutationError] = useState("")
  const [branchMutationError, setBranchMutationError] = useState("")

  const activeWorkspace = activeBranchId
    ? (branchWorkspaces[activeBranchId] ?? createEmptyBranchWorkspace(activeBranchId))
    : createEmptyBranchWorkspace("")

  const accessibleBranchIds = useMemo(
    () => getMemberBranchIds(currentMember),
    [currentMember]
  )
  const accessibleBranches = useMemo(() => {
    const allowed = new Set(accessibleBranchIds)
    return branches.filter((branch) => allowed.has(branch.id))
  }, [accessibleBranchIds, branches])

  const activeBranch =
    branches.find((branch) => branch.id === activeBranchId) ??
    accessibleBranches[0]

  const ensureBranchWorkspace = useCallback(
    (branchId: string, memberId: string) => {
      if (!branchId) {
        return
      }

      setBranchWorkspaces((workspaces) =>
        workspaces[branchId]
          ? workspaces
          : {
              ...workspaces,
              [branchId]: createBranchWorkspace(memberId, branchId),
            }
      )
    },
    []
  )

  const updateBranchWorkspace = useCallback(
    (
      branchId: string,
      updater: (workspace: BranchWorkspace) => BranchWorkspace
    ) => {
      if (!branchId) {
        return
      }

      setBranchWorkspaces((workspaces) => {
        const workspace =
          workspaces[branchId] ?? createEmptyBranchWorkspace(branchId)

        return {
          ...workspaces,
          [branchId]: updater(workspace),
        }
      })
    },
    []
  )

  const syncBranchInventorySnapshot = useCallback(
    (branchId: string, snapshot: NormalizedInventorySnapshot) => {
      updateBranchWorkspace(branchId, (workspace) =>
        mergeInventorySnapshot(workspace, snapshot)
      )
    },
    [updateBranchWorkspace]
  )

  const syncBranchInventoryRow = useCallback(
    (branchId: string, row: NormalizedInventoryRow) => {
      updateBranchWorkspace(branchId, (workspace) =>
        mergeInventoryRow(workspace, row)
      )
    },
    [updateBranchWorkspace]
  )

  const syncBranchRecipesSnapshot = useCallback(
    (branchId: string, snapshot: NormalizedRecipeSnapshot) => {
      updateBranchWorkspace(branchId, (workspace) =>
        mergeRecipeSnapshot(workspace, snapshot)
      )
    },
    [updateBranchWorkspace]
  )

  const clearAccountQueryCache = useCallback(() => {
    for (const queryKey of [
      branchesQueryKey,
      ["easyreceipt", "members"] as const,
      ["easyreceipt", "reports"] as const,
      ["easyreceipt", "dashboard"] as const,
      ["easyreceipt", "inventory"] as const,
      ["easyreceipt", "purchases"] as const,
      ["easyreceipt", "recipes"] as const,
    ]) {
      queryClient.removeQueries({ queryKey })
    }
  }, [queryClient])

  const syncAuthenticatedMember = useCallback((member: Member) => {
    const nextMember = {
      ...member,
      lastActive: activeMemberLabel,
    }
    const nextBranchId = preferredBranchId(member, readBranchSession())

    setCurrentMember(nextMember)
    setMembers((items) => {
      const existingMember = items.some((item) => item.id === member.id)

      return existingMember
        ? items.map((item) => (item.id === member.id ? nextMember : item))
        : [nextMember, ...items]
    })
    setActiveBranchId(nextBranchId)
    saveMemberSession(member.id)
    if (nextBranchId) {
      saveBranchSession(nextBranchId)
    }
    setActiveView("purchase")
  }, [])

  const clearAuthenticatedMember = useCallback(() => {
    clearMemberSession()
    clearBranchSession()
    clearAccountQueryCache()
    setCurrentMember(null)
    setBranches([])
    setMembers([])
    setActiveBranchId("")
    setBranchWorkspaces({})
    setActiveView("purchase")
  }, [clearAccountQueryCache])

  const activePurchaseDate =
    activeWorkspace.purchaseDate ?? createEmptyBranchWorkspace("").purchaseDate
  const purchaseDateKey = bangkokDateKey(activePurchaseDate)
  const purchaseScanContextRef = useRef({
    branchId: activeBranchId,
    dateKey: purchaseDateKey,
  })
  useEffect(() => {
    purchaseScanContextRef.current = {
      branchId: activeBranchId,
      dateKey: purchaseDateKey,
    }
  }, [activeBranchId, purchaseDateKey])
  const activeUsageDate =
    activeWorkspace.usageDate ?? createEmptyBranchWorkspace("").usageDate
  const usageDateKey = bangkokDateKey(activeUsageDate)
  const usageScanContextRef = useRef({
    branchId: activeBranchId,
    dateKey: usageDateKey,
  })
  useEffect(() => {
    usageScanContextRef.current = {
      branchId: activeBranchId,
      dateKey: usageDateKey,
    }
  }, [activeBranchId, usageDateKey])
  const canViewPurchase = memberCanViewMenu(currentMember, "purchase")
  const canViewUsage = memberCanViewMenu(currentMember, "usage")
  const canViewRecipes = memberCanViewMenu(currentMember, "recipes")
  const canViewReports = memberCanViewMenu(currentMember, "reports")
  const canViewMembers = memberCanViewMenu(currentMember, "members")
  const canViewBudgets = memberCanViewMenu(currentMember, "budgets")
  const canManageBranches = currentMember?.role === "owner"
  const hasPortalView = Boolean(routeActiveView)
  const shouldLoadDashboard = Boolean(
    hasPortalView &&
      currentMember &&
      activeBranchId &&
      effectiveActiveView === "dashboard"
  )
  const shouldLoadPurchases = Boolean(
    hasPortalView &&
      currentMember &&
      activeBranchId &&
      canViewPurchase &&
      effectiveActiveView === "purchase"
  )
  const shouldLoadUsageMovements = Boolean(
    hasPortalView &&
      currentMember &&
      activeBranchId &&
      canViewUsage &&
      effectiveActiveView === "usage"
  )
  const shouldLoadUsageReasons = Boolean(
    hasPortalView &&
      currentMember &&
      activeBranchId &&
      canViewUsage &&
      effectiveActiveView === "usage"
  )
  const shouldLoadRecipes = Boolean(
    hasPortalView &&
      currentMember &&
      activeBranchId &&
      canViewRecipes &&
      effectiveActiveView === "recipes"
  )
  const shouldLoadInventory = Boolean(
    hasPortalView &&
      currentMember &&
      activeBranchId
  )
  const shouldLoadReports = Boolean(
    hasPortalView &&
      currentMember &&
      canViewReports &&
      (effectiveActiveView === "reports" ||
        (effectiveActiveView === "budgets" && canViewBudgets))
  )
  const shouldLoadMembers = Boolean(
    hasPortalView && currentMember && canViewMembers && effectiveActiveView === "members"
  )
  const shouldLoadManagedBranches = Boolean(
    hasPortalView && canManageBranches && effectiveActiveView === "branches"
  )

  const authSessionQuery = useQuery({
    queryKey: authSessionQueryKey,
    queryFn: apiGetCurrentMember,
    staleTime: 60_000,
  })

  const branchesQuery = useQuery({
    queryKey: branchesQueryKey,
    queryFn: apiGetBranches,
    enabled: Boolean(currentMember),
    staleTime: 60_000,
  })

  const managedBranchesQuery = useQuery({
    queryKey: managedBranchesQueryKey,
    queryFn: apiGetManagedBranches,
    enabled: shouldLoadManagedBranches,
    staleTime: 30_000,
  })

  const dashboardQuery = useQuery({
    queryKey: dashboardQueryKey(activeBranchId),
    queryFn: () => apiGetBranchDashboard(activeBranchId),
    enabled: shouldLoadDashboard,
    staleTime: 15_000,
  })

  const inventoryQuery = useQuery({
    queryKey: inventoryQueryKey(activeBranchId),
    queryFn: () => apiGetBranchInventory(activeBranchId),
    enabled: shouldLoadInventory,
    staleTime: 15_000,
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
  })

  const purchasesQuery = useQuery({
    queryKey: purchasesQueryKey(activeBranchId, purchaseDateKey),
    queryFn: () => apiGetBranchPurchases(activeBranchId, { date: purchaseDateKey }),
    enabled: shouldLoadPurchases,
    staleTime: 15_000,
  })

  const usageMovementsQuery = useQuery({
    queryKey: usageMovementsQueryKey(activeBranchId, usageDateKey),
    queryFn: () =>
      apiGetBranchInventoryMovements(activeBranchId, {
        date: usageDateKey,
        movementType: "usage_out",
      }),
    enabled: shouldLoadUsageMovements,
    staleTime: 15_000,
  })

  const notificationsQuery = useQuery({
    queryKey: notificationsQueryKey(activeBranchId),
    queryFn: () => apiGetNotifications(activeBranchId, { days: 7, limit: 50 }),
    enabled: Boolean(hasPortalView && currentMember && activeBranchId),
    staleTime: 30_000,
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
  })

  const usageReasonsQuery = useQuery({
    queryKey: usageReasonsQueryKey(activeBranchId),
    queryFn: () => apiGetBranchUsageReasons(activeBranchId),
    enabled: shouldLoadUsageReasons,
    staleTime: 60_000,
  })

  const recipesQuery = useQuery({
    queryKey: recipesQueryKey(activeBranchId),
    queryFn: () => apiGetBranchRecipes(activeBranchId),
    enabled: shouldLoadRecipes,
    staleTime: 15_000,
  })

  const todayReportDateKey = bangkokDateKey(new Date())
  const reportQueryRange =
    effectiveActiveView === "reports"
      ? reportDateRangeKeys
      : { from: todayReportDateKey, to: todayReportDateKey }
  const reportsQuery = useQuery({
    queryKey: reportSummaryQueryKey(reportQueryRange.from, reportQueryRange.to),
    queryFn: () => apiGetReportSummary(reportQueryRange),
    enabled: shouldLoadReports,
    staleTime: 15_000,
  })

  const membersQuery = useQuery({
    queryKey: membersQueryKey(currentMember?.id ?? ""),
    queryFn: apiGetMembers,
    enabled: shouldLoadMembers,
    staleTime: 30_000,
  })

  const loginMutation = useMutation({
    mutationFn: apiLogin,
    onSuccess: ({ member, branches }) => {
      clearAccountQueryCache()
      queryClient.setQueryData(authSessionQueryKey, member)
      queryClient.setQueryData(branchesQueryKey, branches)
      syncAuthenticatedMember(member)
      setBranches(branches)
      setIsAuthReady(true)
    },
  })

  const logoutMutation = useMutation({
    mutationFn: apiLogout,
    onSettled: () => {
      queryClient.setQueryData(authSessionQueryKey, null)
      clearAuthenticatedMember()
      setIsAuthReady(true)
    },
  })

  const updateBranchBudgetMutation = useMutation({
    mutationFn: ({
      branchId,
      dailyPurchaseBudget,
    }: {
      branchId: string
      dailyPurchaseBudget: number | null
    }) => apiUpdateBranchBudget(branchId, { dailyPurchaseBudget }),
    onSuccess: (branch) => {
      setBranches((items) =>
        items.map((item) => (item.id === branch.id ? branch : item))
      )
      queryClient.setQueryData<Branch[]>(branchesQueryKey, (items) =>
        items?.map((item) => (item.id === branch.id ? branch : item))
      )
      void queryClient.invalidateQueries({ queryKey: branchesQueryKey })
      void queryClient.invalidateQueries({
        queryKey: dashboardQueryKey(branch.id),
      })
      void queryClient.invalidateQueries({
        queryKey: ["easyreceipt", "purchases", branch.id],
      })
    },
  })

  const refreshBranchManagementQueries = useCallback(async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: authSessionQueryKey }),
      queryClient.invalidateQueries({ queryKey: branchesQueryKey }),
      queryClient.invalidateQueries({ queryKey: managedBranchesQueryKey }),
      queryClient.invalidateQueries({ queryKey: ["easyreceipt", "members"] }),
      queryClient.invalidateQueries({ queryKey: reportsQueryKey }),
    ])
  }, [queryClient])

  const createBranchMutation = useMutation({
    mutationFn: (input: CreateBranchApiInput) => apiCreateBranch(input),
    onMutate: () => setBranchMutationError(""),
    onSuccess: async (branch) => {
      setBranches((items) =>
        items.some((item) => item.id === branch.id) ? items : [...items, branch]
      )
      setCurrentMember((member) =>
        member && !member.branchIds.includes(branch.id)
          ? { ...member, branchIds: [...member.branchIds, branch.id] }
          : member
      )
      await refreshBranchManagementQueries()
    },
    onError: (error) => {
      setBranchMutationError(errorMessage(error, "ไม่สามารถเพิ่มสาขาได้"))
    },
  })

  const updateBranchMutation = useMutation({
    mutationFn: ({ branchId, input }: { branchId: string; input: UpdateBranchApiInput }) =>
      apiUpdateBranch(branchId, input),
    onMutate: () => setBranchMutationError(""),
    onSuccess: async (branch) => {
      setBranches((items) =>
        items.map((item) => (item.id === branch.id ? branch : item))
      )
      await refreshBranchManagementQueries()
    },
    onError: (error) => {
      setBranchMutationError(errorMessage(error, "ไม่สามารถแก้ไขสาขาได้"))
    },
  })

  const deactivateBranchMutation = useMutation({
    mutationFn: (branchId: string) => apiDeactivateBranch(branchId),
    onMutate: () => setBranchMutationError(""),
    onSuccess: async (_, branchId) => {
      const remainingBranches = branches.filter((branch) => branch.id !== branchId)
      setBranches(remainingBranches)
      setCurrentMember((member) =>
        member
          ? {
              ...member,
              branchIds: member.branchIds.filter((id) => id !== branchId),
            }
          : member
      )
      if (activeBranchId === branchId) {
        const nextBranchId = remainingBranches[0]?.id ?? ""
        setActiveBranchId(nextBranchId)
        if (nextBranchId) {
          saveBranchSession(nextBranchId)
        } else {
          clearBranchSession()
        }
      }
      await refreshBranchManagementQueries()
    },
    onError: (error) => {
      setBranchMutationError(errorMessage(error, "ไม่สามารถปิดใช้งานสาขาได้"))
    },
  })

  const restoreBranchMutation = useMutation({
    mutationFn: (branchId: string) => apiRestoreBranch(branchId),
    onMutate: () => setBranchMutationError(""),
    onSuccess: async (branch) => {
      setBranches((items) =>
        items.some((item) => item.id === branch.id) ? items : [...items, branch]
      )
      setCurrentMember((member) =>
        member && !member.branchIds.includes(branch.id)
          ? { ...member, branchIds: [...member.branchIds, branch.id] }
          : member
      )
      await refreshBranchManagementQueries()
    },
    onError: (error) => {
      setBranchMutationError(errorMessage(error, "ไม่สามารถเปิดใช้งานสาขาได้"))
    },
  })

  const createIngredientMutation = useMutation({
    mutationFn: ({
      branchId,
      input,
    }: {
      branchId: string
      input: NewIngredientFromPurchaseInput
    }) => apiCreateBranchIngredientFromPurchase(branchId, input),
    onMutate: () => {
      setInventoryMutationError("")
    },
    onSuccess: (row, variables) => {
      syncBranchInventoryRow(variables.branchId, row)
      void queryClient.invalidateQueries({
        queryKey: ["easyreceipt", "inventory"],
      })
    },
    onError: (error) => {
      setInventoryMutationError(
        errorMessage(error, "ไม่สามารถเพิ่มวัตถุดิบใหม่ได้")
      )
    },
  })

  const updateInventoryMutation = useMutation({
    mutationFn: ({
      branchId,
      ingredientId,
      input,
    }: {
      branchId: string
      ingredientId: string
      input: UpdateInventoryApiInput
    }) => apiUpdateBranchInventory(branchId, ingredientId, input),
    onMutate: () => {
      setInventoryMutationError("")
    },
    onSuccess: (row, variables) => {
      syncBranchInventoryRow(variables.branchId, row)
      void queryClient.invalidateQueries({
        queryKey: ["easyreceipt", "inventory"],
      })
      void queryClient.invalidateQueries({
        queryKey: dashboardQueryKey(variables.branchId),
      })
      void queryClient.invalidateQueries({
        queryKey: notificationsQueryKey(variables.branchId),
      })
    },
    onError: (error) => {
      setInventoryMutationError(
        errorMessage(error, "Inventory could not be updated.")
      )
    },
  })

  const deleteInventoryMutation = useMutation({
    mutationFn: ({
      branchId,
      ingredientId,
    }: {
      branchId: string
      ingredientId: string
    }) => apiDeleteBranchInventoryItem(branchId, ingredientId),
    onMutate: () => {
      setInventoryMutationError("")
    },
    onSuccess: async (_, variables) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["easyreceipt", "inventory"],
        }),
        queryClient.invalidateQueries({
          queryKey: dashboardQueryKey(variables.branchId),
        }),
        queryClient.invalidateQueries({
          queryKey: notificationsQueryKey(variables.branchId),
        }),
      ])
    },
    onError: (error) => {
      setInventoryMutationError(
        errorMessage(error, "ไม่สามารถลบวัตถุดิบออกจากคลังได้")
      )
    },
  })

  const createStockOutMutation = useMutation({
    mutationFn: ({
      branchId,
      input,
    }: {
      branchId: string
      input: StockOutInput
    }) => apiCreateBranchStockOut(branchId, input),
    onMutate: () => {
      setInventoryMutationError("")
    },
    onSuccess: (row, variables) => {
      syncBranchInventoryRow(variables.branchId, row)
      void queryClient.invalidateQueries({
        queryKey: inventoryQueryKey(variables.branchId),
      })
      void queryClient.invalidateQueries({
        queryKey: dashboardQueryKey(variables.branchId),
      })
      void queryClient.invalidateQueries({ queryKey: reportsQueryKey })
    },
    onError: (error) => {
      setInventoryMutationError(
        errorMessage(error, "ไม่สามารถตัดสต็อกได้")
      )
    },
  })

  const createUsageMutation = useMutation({
    mutationFn: ({
      branchId,
      input,
    }: {
      branchId: string
      input: UsageBatchInput
    }) => apiCreateBranchUsageBatch(branchId, input),
    onMutate: () => {
      setInventoryMutationError("")
    },
    onSuccess: (result, variables) => {
      for (const row of result.inventoryRows) {
        syncBranchInventoryRow(variables.branchId, row)
      }
      void queryClient.invalidateQueries({
        queryKey: inventoryQueryKey(variables.branchId),
      })
      void queryClient.invalidateQueries({
        queryKey: dashboardQueryKey(variables.branchId),
      })
      void queryClient.invalidateQueries({
        queryKey: usageMovementsQueryKey(variables.branchId, usageDateKey),
      })
      void queryClient.invalidateQueries({
        queryKey: notificationsQueryKey(variables.branchId),
      })
      void queryClient.invalidateQueries({ queryKey: reportsQueryKey })
    },
    onError: (error) => {
      setInventoryMutationError(
        errorMessage(error, "ไม่สามารถบันทึกของใช้ไปได้")
      )
    },
  })

  const createPurchaseMutation = useMutation({
    mutationFn: ({
      branchId,
      input,
    }: {
      branchId: string
      input: {
        purchaseDate: string
        status?: "draft" | "saved"
        bills: {
          name: string
          receiptImage?: StoredPurchaseReceiptImage
          draftPurchaseIds?: string[]
          items: PurchaseItem[]
        }[]
      }
    }) =>
      apiCreateBranchPurchaseBatch(branchId, {
        purchaseDate: input.purchaseDate,
        status: input.status,
        bills: input.bills.map((bill) => ({
          name: bill.name,
          receiptImage: bill.receiptImage,
          draftPurchaseIds: bill.draftPurchaseIds,
          items: bill.items.map((item) => ({
            ingredientId: item.ingredientId,
            quantity: item.quantity,
            unit: item.unit,
            unitPrice: item.unitPrice,
          })),
        })),
      }),
    onMutate: () => {
      setPurchaseMutationError("")
    },
    onError: (error) => {
      setPurchaseMutationError(
        errorMessage(error, "ไม่สามารถบันทึกใบซื้อได้")
      )
    },
  })

  const scanPurchaseMutation = useMutation({
    mutationFn: ({
      branchId,
      image,
    }: {
      branchId: string
      image: PurchaseScanImageInput
    }) => apiScanBranchPurchase(branchId, image),
    onMutate: () => {
      setPurchaseScanError("")
    },
    onError: (error) => {
      setPurchaseScanError(
        errorMessage(error, "ไม่สามารถอ่านข้อความจากรูปได้")
      )
    },
  })

  const importPurchaseTextMutation = useMutation({
    mutationFn: ({
      branchId,
      text,
      mode,
    }: {
      branchId: string
      text: string
      mode: PurchaseTextImportMode
    }) => apiImportBranchPurchaseText(branchId, text, mode),
    onMutate: () => {
      setPurchaseTextImportError("")
    },
    onError: (error) => {
      setPurchaseTextImportError(
        errorMessage(error, "ไม่สามารถสร้างบิลจากรายการรวมได้")
      )
    },
  })

  const importUsageTextMutation = useMutation({
    mutationFn: ({
      branchId,
      text,
      mode,
    }: {
      branchId: string
      text: string
      mode: UsageTextImportMode
    }) => apiImportBranchUsageText(branchId, text, mode),
    onMutate: () => {
      setUsageTextImportError("")
    },
    onError: (error) => {
      setUsageTextImportError(
        errorMessage(error, "ไม่สามารถสร้างรอบจากรายการรวมได้")
      )
    },
  })

  const scanUsageMutation = useMutation({
    mutationFn: ({
      branchId,
      image,
    }: {
      branchId: string
      image: PurchaseScanImageInput
    }) => apiScanBranchUsage(branchId, image),
    onMutate: () => {
      setUsageScanError("")
    },
    onError: (error) => {
      setUsageScanError(
        errorMessage(error, "ไม่สามารถอ่านข้อความจากรูปได้")
      )
    },
  })

  const uploadPurchaseReceiptMutation = useMutation({
    mutationFn: ({
      branchId,
      image,
    }: {
      branchId: string
      image: PurchaseScanImageInput
    }) => apiUploadBranchPurchaseReceiptImage(branchId, image),
    onMutate: () => {
      setPurchaseMutationError("")
    },
    onError: (error) => {
      setPurchaseMutationError(
        errorMessage(error, "ไม่สามารถบันทึกรูปบิลได้")
      )
    },
  })

  const uploadUsageReceiptMutation = useMutation({
    mutationFn: ({
      branchId,
      image,
    }: {
      branchId: string
      image: PurchaseScanImageInput
    }) => apiUploadBranchUsageReceiptImage(branchId, image),
    onMutate: () => {
      setInventoryMutationError("")
    },
    onError: (error) => {
      setInventoryMutationError(
        errorMessage(error, "ไม่สามารถบันทึกรูปบิลของใช้ไปได้")
      )
    },
  })

  const deletePurchaseDraftMutation = useMutation({
    mutationFn: ({
      branchId,
      purchaseId,
    }: {
      branchId: string
      purchaseId: string
    }) => apiDeleteBranchPurchaseDraft(branchId, purchaseId),
    onMutate: () => {
      setPurchaseMutationError("")
    },
    onError: (error) => {
      setPurchaseMutationError(
        errorMessage(error, "Purchase draft could not be deleted.")
      )
    },
  })

  const updatePurchaseDraftMutation = useMutation({
    mutationFn: ({
      branchId,
      purchaseId,
      purchaseDate,
      name,
      items,
    }: {
      branchId: string
      purchaseId: string
      purchaseDate: string
      name: string
      items: PurchaseItem[]
    }) =>
      apiUpdateBranchPurchaseDraft(branchId, purchaseId, {
        purchaseDate,
        name,
        items: items.map((item) => ({
          ingredientId: item.ingredientId,
          quantity: item.quantity,
          unit: item.unit,
          unitPrice: item.unitPrice,
        })),
      }),
    onMutate: () => {
      setPurchaseMutationError("")
    },
    onError: (error) => {
      setPurchaseMutationError(
        errorMessage(error, "ไม่สามารถแก้ไขฉบับร่างได้")
      )
    },
  })

  const deletePurchaseDraftItemMutation = useMutation({
    mutationFn: ({
      branchId,
      purchaseId,
      itemId,
    }: {
      branchId: string
      purchaseId: string
      itemId: string
    }) => apiDeleteBranchPurchaseDraftItem(branchId, purchaseId, itemId),
    onMutate: () => {
      setPurchaseMutationError("")
    },
    onError: (error) => {
      setPurchaseMutationError(
        errorMessage(error, "Purchase draft item could not be deleted.")
      )
    },
  })

  const deleteSavedPurchaseMutation = useMutation({
    mutationFn: ({
      branchId,
      purchaseId,
    }: {
      branchId: string
      purchaseId: string
    }) => apiDeleteBranchPurchase(branchId, purchaseId),
    onMutate: () => {
      setPurchaseMutationError("")
    },
  })

  const deleteUsageBatchMutation = useMutation({
    mutationFn: ({
      branchId,
      movementIds,
    }: {
      branchId: string
      movementIds: string[]
    }) => apiDeleteBranchUsageBatch(branchId, movementIds),
    onMutate: () => {
      setInventoryMutationError("")
    },
  })

  const createRecipeMutation = useMutation({
    mutationFn: ({
      branchId,
      input,
    }: {
      branchId: string
      input: RecipeFormInput
    }) => apiCreateBranchRecipe(branchId, input),
    onMutate: () => {
      setRecipeMutationError("")
    },
    onError: (error) => {
      setRecipeMutationError(
        errorMessage(error, "Recipe could not be created.")
      )
    },
  })

  const updateRecipeMutation = useMutation({
    mutationFn: ({
      branchId,
      recipeId,
      input,
    }: {
      branchId: string
      recipeId: string
      input: RecipeFormInput
    }) => apiUpdateBranchRecipe(branchId, recipeId, input),
    onMutate: () => {
      setRecipeMutationError("")
    },
    onError: (error) => {
      setRecipeMutationError(
        errorMessage(error, "Recipe could not be updated.")
      )
    },
  })

  const deleteRecipeMutation = useMutation({
    mutationFn: ({
      branchId,
      recipeId,
    }: {
      branchId: string
      recipeId: string
    }) => apiDeleteBranchRecipe(branchId, recipeId),
    onMutate: () => {
      setRecipeMutationError("")
    },
    onError: (error) => {
      setRecipeMutationError(
        errorMessage(error, "Recipe could not be deleted.")
      )
    },
  })

  const pinRecipeMutation = useMutation({
    mutationFn: ({
      branchId,
      recipeId,
    }: {
      branchId: string
      recipeId: string
    }) => apiPinBranchRecipe(branchId, recipeId),
    onMutate: () => {
      setRecipeMutationError("")
    },
    onError: (error) => {
      setRecipeMutationError(errorMessage(error, "Recipe could not be pinned."))
    },
  })

  const unpinRecipeMutation = useMutation({
    mutationFn: ({
      branchId,
      recipeId,
    }: {
      branchId: string
      recipeId: string
    }) => apiUnpinBranchRecipe(branchId, recipeId),
    onMutate: () => {
      setRecipeMutationError("")
    },
    onError: (error) => {
      setRecipeMutationError(
        errorMessage(error, "Recipe could not be unpinned.")
      )
    },
  })

  const cookRecipeMutation = useMutation({
    mutationFn: ({
      branchId,
      planId,
    }: {
      branchId: string
      planId: string
    }) => apiCookBranchRecipePlan(branchId, planId),
    onMutate: () => {
      setRecipeMutationError("")
    },
    onError: (error) => {
      setRecipeMutationError(errorMessage(error, "Recipe could not be cooked."))
    },
  })

  const addMemberMutation = useMutation({
    mutationFn: (input: AddMemberApiInput) => apiAddMember(input),
    onMutate: () => {
      setMemberMutationError("")
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["easyreceipt", "members"] })
    },
    onError: (error) => {
      setMemberMutationError(
        errorMessage(error, "ไม่สามารถเพิ่มสมาชิกได้")
      )
    },
  })

  const updateMemberMutation = useMutation({
    mutationFn: ({
      memberId,
      input,
    }: {
      memberId: string
      input: UpdateMemberApiInput
    }) => apiUpdateMember(memberId, input),
    onMutate: () => {
      setMemberMutationError("")
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["easyreceipt", "members"] })
    },
    onError: (error) => {
      setMemberMutationError(
        errorMessage(error, "ไม่สามารถแก้ไขข้อมูลสมาชิกได้")
      )
    },
  })

  useEffect(() => {
    if (authSessionQuery.isPending) {
      return
    }

    const timeoutId = window.setTimeout(() => {
      if (authSessionQuery.isError || !authSessionQuery.data) {
        clearAuthenticatedMember()
        setIsAuthReady(true)
        return
      }

      if (authSessionQuery.data.status !== "active") {
        clearAuthenticatedMember()
        setIsAuthReady(true)
        return
      }

      syncAuthenticatedMember(authSessionQuery.data)
      setIsAuthReady(true)
    }, 0)

    return () => window.clearTimeout(timeoutId)
  }, [
    authSessionQuery.data,
    authSessionQuery.isError,
    authSessionQuery.isPending,
    clearAuthenticatedMember,
    syncAuthenticatedMember,
  ])

  useEffect(() => {
    if (!branchesQuery.data) {
      return
    }

    const data = branchesQuery.data
    const timeoutId = window.setTimeout(() => {
      setBranches(data)
    }, 0)

    return () => window.clearTimeout(timeoutId)
  }, [branchesQuery.data])

  useEffect(() => {
    if (!activeBranchId || !currentMember) {
      return
    }

    const timeoutId = window.setTimeout(() => {
      ensureBranchWorkspace(activeBranchId, currentMember.id)
    }, 0)

    return () => window.clearTimeout(timeoutId)
  }, [activeBranchId, currentMember, ensureBranchWorkspace])

  const activeFormDraftRef = useRef<{
    memberId: string
    workspace: BranchWorkspace
  } | null>(null)

  useEffect(() => {
    const workspace = branchWorkspaces[activeBranchId]

    if (!currentMember || !workspace) {
      activeFormDraftRef.current = null
      return
    }

    activeFormDraftRef.current = {
      memberId: currentMember.id,
      workspace,
    }
    persistFormDraft(currentMember.id, workspace)
  }, [activeBranchId, branchWorkspaces, currentMember])

  useEffect(() => {
    function persistCurrentFormDraft() {
      const current = activeFormDraftRef.current

      if (current) {
        persistFormDraft(current.memberId, current.workspace)
      }
    }

    function handleVisibilityChange() {
      if (document.visibilityState === "hidden") {
        persistCurrentFormDraft()
      }
    }

    window.addEventListener("pagehide", persistCurrentFormDraft)
    document.addEventListener("visibilitychange", handleVisibilityChange)

    return () => {
      window.removeEventListener("pagehide", persistCurrentFormDraft)
      document.removeEventListener("visibilitychange", handleVisibilityChange)
    }
  }, [])

  useEffect(() => {
    if (!currentMember || accessibleBranchIds.length === 0) {
      return
    }

    if (activeBranchId && accessibleBranchIds.includes(activeBranchId)) {
      return
    }

    const timeoutId = window.setTimeout(() => {
      const nextBranchId = preferredBranchId(currentMember)
      setActiveBranchId(nextBranchId)
      if (nextBranchId) {
        saveBranchSession(nextBranchId)
      }
    }, 0)

    return () => window.clearTimeout(timeoutId)
  }, [accessibleBranchIds, activeBranchId, currentMember])

  useEffect(() => {
    if (!inventoryQuery.data) {
      return
    }

    const branchId = activeBranchId
    const timeoutId = window.setTimeout(() => {
      syncBranchInventorySnapshot(branchId, inventoryQuery.data)
    }, 0)

    return () => window.clearTimeout(timeoutId)
  }, [activeBranchId, inventoryQuery.data, syncBranchInventorySnapshot])

  useEffect(() => {
    if (!recipesQuery.data) {
      return
    }

    const branchId = activeBranchId
    const timeoutId = window.setTimeout(() => {
      syncBranchRecipesSnapshot(branchId, recipesQuery.data)
    }, 0)

    return () => window.clearTimeout(timeoutId)
  }, [activeBranchId, recipesQuery.data, syncBranchRecipesSnapshot])

  useEffect(() => {
    if (!membersQuery.data) {
      return
    }

    const data = membersQuery.data
    const timeoutId = window.setTimeout(() => {
      setMembers(data)
    }, 0)

    return () => window.clearTimeout(timeoutId)
  }, [membersQuery.data])

  const ingredientList = activeWorkspace.ingredients
  const inventoryList = activeWorkspace.inventoryItems
  const recipeList = activeWorkspace.recipes
  const pinnedRecipeIds = activeWorkspace.pinnedRecipeIds
  const cookedRecipeIds = activeWorkspace.cookedRecipeIds
  const recipePlanByRecipeId = activeWorkspace.recipePlanByRecipeId
  const purchaseDate = activeWorkspace.purchaseDate
  const purchaseItems = activeWorkspace.purchaseItems
  const editingPurchaseDraftId = activeWorkspace.editingPurchaseDraftId
  const usageDate = activeWorkspace.usageDate
  const usageItems = activeWorkspace.usageItems
  const purchaseHistory = useMemo(
    () => purchasesQuery.data ?? [],
    [purchasesQuery.data]
  )
  const savedPurchaseHistory = useMemo(
    () => purchaseHistory.filter((purchase) => purchase.status !== "draft"),
    [purchaseHistory]
  )
  const draftPurchaseHistory = useMemo(
    () => purchaseHistory.filter((purchase) => purchase.status === "draft"),
    [purchaseHistory]
  )
  const uneditedDraftPurchaseHistory = useMemo(
    () =>
      draftPurchaseHistory.filter(
        (purchase) => purchase.id !== editingPurchaseDraftId
      ),
    [draftPurchaseHistory, editingPurchaseDraftId]
  )
  const latestDraftPurchase = draftPurchaseHistory[0] ?? null
  const purchaseOrderDraftItems = useMemo<PurchaseItem[]>(
    () =>
      latestDraftPurchase?.items.map((item) => ({
        id: item.id,
        ingredientId: item.ingredientId,
        quantity: item.quantity,
        unit: item.unit,
        unitPrice: item.unitPrice,
      })) ?? [],
    [latestDraftPurchase]
  )
  const purchaseOrderDraftSavedAt = latestDraftPurchase?.purchasedAt ?? null
  const usageMovements = useMemo<NormalizedStockMovement[]>(
    () => usageMovementsQuery.data ?? [],
    [usageMovementsQuery.data]
  )
  const usageReasons = useMemo(
    () => usageReasonsQuery.data ?? [],
    [usageReasonsQuery.data]
  )
  const savedPurchaseTotalForDate = useMemo(
    () =>
      savedPurchaseHistory.reduce(
        (total, purchase) => total + purchase.total,
        0
      ),
    [savedPurchaseHistory]
  )
  const draftPurchaseTotalForDate = useMemo(
    () =>
      uneditedDraftPurchaseHistory.reduce(
        (total, purchase) => total + purchase.total,
        0
      ),
    [uneditedDraftPurchaseHistory]
  )
  const dashboardSummary = dashboardQuery.data ?? emptyDashboard
  const reportSummary = useMemo(
    () =>
      reportsQuery.data ?? {
        ...emptyReport,
        branchCount: accessibleBranches.length,
        branchNames: accessibleBranches.map((branch) => branch.name),
      },
    [accessibleBranches, reportsQuery.data]
  )

  function updateActiveWorkspace(
    updater: (workspace: BranchWorkspace) => BranchWorkspace
  ) {
    updateBranchWorkspace(activeBranchId, updater)
  }

  const ingredientById = useMemo(
    () =>
      new Map(
        ingredientList.map((ingredient) => [ingredient.id, ingredient] as const)
      ),
    [ingredientList]
  )

  const currentPurchaseTotal = useMemo(
    () => purchaseTotal(purchaseItems),
    [purchaseItems]
  )
  const purchaseBudgetStatus = useMemo<PurchaseBudgetStatus>(() => {
    const budget = activeBranch?.dailyPurchaseBudget ?? null
    const used = roundMoney(savedPurchaseTotalForDate)
    const draft = roundMoney(currentPurchaseTotal + draftPurchaseTotalForDate)
    const projected = roundMoney(used + draft)
    const isLimited = budget !== null

    return {
      budget,
      used,
      draft,
      projected,
      remaining: isLimited ? Math.max(roundMoney(budget - projected), 0) : null,
      isLimited,
      isOverBudget: isLimited && projected > budget,
    }
  }, [
    activeBranch?.dailyPurchaseBudget,
    currentPurchaseTotal,
    draftPurchaseTotalForDate,
    savedPurchaseTotalForDate,
  ])

  const incomingByIngredient = useMemo(() => {
    const incoming = new Map<string, number>()

    const draftItems = uneditedDraftPurchaseHistory.flatMap(
      (purchase) => purchase.items
    )

    for (const item of [...draftItems, ...purchaseItems]) {
      if (!item.ingredientId || item.quantity <= 0) {
        continue
      }

      incoming.set(
        item.ingredientId,
        roundQuantity(
          (incoming.get(item.ingredientId) ?? 0) + item.quantity
        )
      )
    }

    return incoming
  }, [purchaseItems, uneditedDraftPurchaseHistory])

  const reservedByIngredient = useMemo(() => {
    const reserved = new Map<string, number>()

    for (const recipe of recipeList) {
      if (!pinnedRecipeIds.has(recipe.id) || cookedRecipeIds.has(recipe.id)) {
        continue
      }

      for (const item of recipe.ingredients) {
        reserved.set(
          item.ingredientId,
          (reserved.get(item.ingredientId) ?? 0) + item.quantity
        )
      }
    }

    return reserved
  }, [cookedRecipeIds, pinnedRecipeIds, recipeList])

  const inventoryRows = useMemo<InventoryRow[]>(() => {
    const rows: InventoryRow[] = []

    for (const item of inventoryList) {
      const ingredient = ingredientById.get(item.ingredientId)

      if (!ingredient) {
        continue
      }

      const incoming = incomingByIngredient.get(item.ingredientId) ?? 0
      const reserved = Math.max(
        item.reserved,
        reservedByIngredient.get(item.ingredientId) ?? 0
      )
      const available = roundQuantity(Math.max(item.onHand - reserved, 0))
      const suggestedPurchaseQuantity = roundQuantity(
        Math.max(item.reorderPoint - available, reserved - item.onHand, 0)
      )
      const stockPercent = Math.min(
        Math.round((available / Math.max(item.reorderPoint * 2, 1)) * 100),
        100
      )

      rows.push({
        ...item,
        ingredient,
        reserved,
        incoming,
        projected: roundQuantity(item.onHand + incoming),
        available,
        suggestedPurchaseQuantity,
        status: stockStatus({ ...item, onHand: available }),
        stockPercent,
      })
    }

    return rows
  }, [ingredientById, incomingByIngredient, inventoryList, reservedByIngredient])

  const lowStockItems = useMemo(
    () =>
      inventoryRows
        .filter((item) => item.status === "low")
        .sort(
          (first, second) =>
            second.suggestedPurchaseQuantity - first.suggestedPurchaseQuantity
        ),
    [inventoryRows]
  )

  const inventoryRowByIngredientId = useMemo(
    () => new Map(inventoryRows.map((row) => [row.ingredientId, row] as const)),
    [inventoryRows]
  )

  const purchaseOrderRows = useMemo<InventoryRow[]>(() => {
    const rowsByIngredientId = new Map<string, InventoryRow>(
      lowStockItems.map((item) => [item.ingredientId, item])
    )

    for (const item of purchaseOrderDraftItems) {
      if (!item.ingredientId || item.quantity <= 0) {
        continue
      }

      const inventoryRow = inventoryRowByIngredientId.get(item.ingredientId)
      const ingredient = ingredientById.get(item.ingredientId)

      if (!ingredient) {
        continue
      }

      const existingRow = rowsByIngredientId.get(item.ingredientId)
      const onHand = inventoryRow?.onHand ?? existingRow?.onHand ?? 0
      const reserved = inventoryRow?.reserved ?? existingRow?.reserved ?? 0
      const available =
        inventoryRow?.available ?? existingRow?.available ?? Math.max(onHand - reserved, 0)
      const draftQuantity = roundQuantity(item.quantity)

      rowsByIngredientId.set(item.ingredientId, {
        ingredientId: item.ingredientId,
        onHand,
        reserved,
        reorderPoint:
          inventoryRow?.reorderPoint ?? existingRow?.reorderPoint ?? 0,
        costPerUnit: item.unitPrice,
        lastUpdated:
          inventoryRow?.lastUpdated ?? existingRow?.lastUpdated ?? "-",
        ingredient: {
          ...ingredient,
          defaultPrice: item.unitPrice,
          unit: item.unit || ingredient.unit,
        },
        incoming: inventoryRow?.incoming ?? existingRow?.incoming ?? 0,
        projected: inventoryRow?.projected ?? existingRow?.projected ?? onHand,
        available,
        suggestedPurchaseQuantity: Math.max(
          draftQuantity,
          existingRow?.suggestedPurchaseQuantity ?? 0
        ),
        status: inventoryRow?.status ?? existingRow?.status ?? "ok",
        stockPercent: inventoryRow?.stockPercent ?? existingRow?.stockPercent ?? 100,
      })
    }

    return Array.from(rowsByIngredientId.values())
  }, [
    ingredientById,
    inventoryRowByIngredientId,
    lowStockItems,
    purchaseOrderDraftItems,
  ])
  const hasDraftPurchaseOrder = purchaseOrderDraftItems.length > 0
  const hasAutoPurchaseOrder = lowStockItems.length > 0
  const purchaseOrderSource =
    hasDraftPurchaseOrder && hasAutoPurchaseOrder
      ? ("combined" as const)
      : hasDraftPurchaseOrder
        ? ("draft" as const)
        : ("auto" as const)

  const recipeImpacts = useMemo<RecipeImpact[]>(() => {
    return recipeList.map((recipe) => {
      const isPinned = pinnedRecipeIds.has(recipe.id)
      const isCooked = cookedRecipeIds.has(recipe.id)
      const cost = recipe.ingredients.reduce((total, item) => {
        const inventoryItem = inventoryRowByIngredientId.get(item.ingredientId)

        return total + item.quantity * (inventoryItem?.costPerUnit ?? 0)
      }, 0)
      const missingNames = isCooked
        ? []
        : recipe.ingredients
            .filter((item) => {
              const inventoryItem = inventoryRowByIngredientId.get(
                item.ingredientId
              )

              if (!inventoryItem) {
                return true
              }

              const totalReserved = reservedByIngredient.get(item.ingredientId) ?? 0
              const competingReserved = Math.max(totalReserved - item.quantity, 0)
              const availableForRecipe = Math.max(
                inventoryItem.onHand - competingReserved,
                0
              )

              return availableForRecipe < item.quantity
            })
            .map((item) => ingredientById.get(item.ingredientId)?.name)
            .filter((name): name is string => Boolean(name))
      const revenue = recipe.yield * recipe.pricePerServing

      return {
        ...recipe,
        cost,
        revenue,
        margin: revenue - cost,
        canProduce: !isCooked && missingNames.length === 0,
        isCooked,
        isPinned,
        missingNames,
      }
    })
  }, [
    cookedRecipeIds,
    ingredientById,
    inventoryRowByIngredientId,
    pinnedRecipeIds,
    recipeList,
    reservedByIngredient,
  ])

  const pinnedRecipeImpacts = useMemo(
    () => recipeImpacts.filter((recipe) => recipe.isPinned),
    [recipeImpacts]
  )

  const recipeStats = useMemo(() => {
    return {
      total: pinnedRecipeImpacts.length,
      saved: recipeList.length,
      totalIngredients: pinnedRecipeImpacts.reduce(
        (total, recipe) => total + recipe.ingredients.length,
        0
      ),
      ready: pinnedRecipeImpacts.filter((recipe) => recipe.canProduce).length,
    }
  }, [pinnedRecipeImpacts, recipeList])

  const memberStats = useMemo(() => {
    return {
      total: members.length,
      active: members.filter((member) => member.status === "active").length,
      managers: members.filter(
        (member) => member.role === "owner" || member.role === "manager"
      ).length,
    }
  }, [members])

  const canManageMembers = memberCanEditMenu(currentMember, "members")
  const canManageMenuPermissions = currentMember?.role === "owner"
  const canManageIngredientCatalog = currentMember?.role === "owner"
  const canManageBranchBudget = memberCanEditMenu(currentMember, "budgets")
  const canEditPurchase = memberCanEditMenu(currentMember, "purchase")
  const canEditInventory =
    canManageIngredientCatalog || memberCanEditMenu(currentMember, "stock")
  const canEditRecipes = memberCanEditMenu(currentMember, "recipes")
  const canEditUsage = memberCanEditMenu(currentMember, "usage")
  const canDeletePurchaseRecords = canEditPurchase
  const canDeleteUsageRecords = canEditUsage

  const reportPurchaseSeries = useMemo<PurchaseSeriesItem[]>(() => {
    if (savedPurchaseHistory.length > 0) {
      const totalsByLabel = new Map<string, number>()

      for (const purchase of savedPurchaseHistory) {
        const label = dayLabel(purchase.date)
        totalsByLabel.set(label, (totalsByLabel.get(label) ?? 0) + purchase.total)
      }

      return Array.from(totalsByLabel.entries()).map(([label, total]) => ({
        label,
        total,
      }))
    }

    return reportSummary.purchaseTotal > 0
      ? [{ label: "รวม", total: reportSummary.purchaseTotal }]
      : []
  }, [savedPurchaseHistory, reportSummary.purchaseTotal])

  const reportBranchPurchaseSeries = useMemo<BranchReportSeriesItem[]>(
    () =>
      aggregateBranchReportTotals(
        accessibleBranches,
        reportSummary.dailyPurchases
      ),
    [accessibleBranches, reportSummary.dailyPurchases]
  )

  const reportBranchStockOutSeries = useMemo<BranchReportSeriesItem[]>(
    () =>
      aggregateBranchReportTotals(
        accessibleBranches,
        reportSummary.dailyStockOuts
      ),
    [accessibleBranches, reportSummary.dailyStockOuts]
  )

  const reportCashFlowMetrics = useMemo(
    () => buildReportMetrics(reportSummary),
    [reportSummary]
  )
  const activeCashFlowMetrics = useMemo(
    () => buildReportMetrics({
      purchaseTotal: dashboardSummary.purchaseTotal,
      cookingCount: dashboardSummary.cookingCount,
      stockMovementCount: 0,
    }),
    [dashboardSummary]
  )
  const reportBranchSummary = useMemo<BranchReportSummary>(
    () => ({
      branchCount: reportSummary.branchCount,
      branchNames: reportSummary.branchNames,
      helper: `สรุปรวม ${reportSummary.branchCount} สาขาที่มีสิทธิ์`,
    }),
    [reportSummary]
  )
  const dailyBudgetUsageByBranch = useMemo(() => {
    const todayKey = bangkokDateKey(new Date())
    const usage: Record<string, number> = {}

    for (const item of reportSummary.dailyPurchases) {
      if (item.date !== todayKey) {
        continue
      }

      usage[item.branchId] = roundMoney((usage[item.branchId] ?? 0) + item.total)
    }

    return usage
  }, [reportSummary.dailyPurchases])

  const dashboardError = dashboardQuery.isError
    ? errorMessage(dashboardQuery.error, "ไม่สามารถโหลดข้อมูลแดชบอร์ดได้")
    : ""
  const inventoryError =
    inventoryMutationError ||
    (inventoryQuery.isError
      ? errorMessage(
          inventoryQuery.error,
          "ไม่สามารถโหลดข้อมูลคลังวัตถุดิบได้"
        )
      : "")
  const purchaseError =
    purchaseMutationError ||
    (purchasesQuery.isError
      ? errorMessage(purchasesQuery.error, "ไม่สามารถโหลดข้อมูลใบซื้อได้")
      : "")
  const usageError =
    inventoryMutationError ||
    (usageMovementsQuery.isError
      ? errorMessage(
          usageMovementsQuery.error,
          "ไม่สามารถโหลดประวัติของใช้ไปได้"
        )
      : "")
  const recipeError =
    recipeMutationError ||
    (recipesQuery.isError
      ? errorMessage(recipesQuery.error, "ไม่สามารถโหลดข้อมูลสูตรอาหารได้")
      : "")
  const reportsError = reportsQuery.isError
    ? errorMessage(reportsQuery.error, "ไม่สามารถโหลดข้อมูลรายงานได้")
    : ""
  const memberError =
    memberMutationError ||
    (membersQuery.isError
      ? errorMessage(membersQuery.error, "ไม่สามารถโหลดข้อมูลสมาชิกได้")
      : "")

  const isDashboardLoading =
    dashboardQuery.isPending && shouldLoadDashboard
  const isInventoryLoading =
    inventoryQuery.isPending && shouldLoadInventory
  const isPurchasesLoading =
    purchasesQuery.isPending && shouldLoadPurchases
  const isUsageMovementsLoading =
    usageMovementsQuery.isPending && shouldLoadUsageMovements
  const isReportsLoading = reportsQuery.isPending && shouldLoadReports
  const isRecipesLoading =
    recipesQuery.isPending && shouldLoadRecipes
  const isRecipeSaving =
    createRecipeMutation.isPending ||
    updateRecipeMutation.isPending ||
    deleteRecipeMutation.isPending ||
    pinRecipeMutation.isPending ||
    unpinRecipeMutation.isPending ||
    cookRecipeMutation.isPending

  function setActiveBranch(branchId: string) {
    if (!currentMember || !accessibleBranchIds.includes(branchId)) {
      return false
    }

    setActiveBranchId(branchId)
    saveBranchSession(branchId)
    ensureBranchWorkspace(branchId, currentMember.id)

    return true
  }

  function setPurchaseDate(date: Date) {
    updateActiveWorkspace((workspace) => ({
      ...workspace,
      purchaseDate: date,
    }))
  }

  function setUsageDate(date: Date) {
    updateActiveWorkspace((workspace) => ({
      ...workspace,
      usageDate: date,
    }))
  }

  function saveFormDraft(type: "purchase" | "usage" = "purchase"): ActionResult {
    if (!currentMember || !activeBranchId) {
      return {
        ok: false,
        error: "ยังไม่ได้เข้าสู่ระบบหรือเลือกสาขา",
      }
    }

    const workspace = branchWorkspaces[activeBranchId] ?? activeWorkspace
    const workspaceToPersist =
      type === "usage"
        ? {
            ...workspace,
            usageFormDraftSavedSignature: usageFormDraftSignature(workspace),
          }
        : workspace

    const didPersist = persistFormDraft(currentMember.id, workspaceToPersist)

    if (didPersist && type === "usage") {
      updateBranchWorkspace(activeBranchId, () => workspaceToPersist)
    }

    return didPersist
      ? { ok: true }
      : {
          ok: false,
          error: "พื้นที่จัดเก็บในอุปกรณ์ไม่เพียงพอ กรุณาลองลบข้อมูลเว็บไซต์เก่าแล้วบันทึกอีกครั้ง",
        }
  }

  async function login(username: string, password: string) {
    const session = await loginMutation
      .mutateAsync({
        username: username.trim().toLowerCase(),
        password,
      })
      .catch(() => null)

    return Boolean(session?.member.status === "active")
  }

  function logout() {
    queryClient.setQueryData(authSessionQueryKey, null)
    clearAccountQueryCache()
    clearAuthenticatedMember()
    logoutMutation.mutate()
  }

  function updatePurchaseItem(
    itemId: string,
    patch: Partial<Omit<PurchaseItem, "id">>
  ) {
    updateActiveWorkspace((workspace) => {
      const currentItem = workspace.purchaseItems.find(
        (item) => item.id === itemId
      )

      if (!currentItem) {
        return workspace
      }

      const nextItem = { ...currentItem, ...patch }
      if ("unitPrice" in patch) nextItem.useBranchCost = false

      if (Object.keys(patch).length > 0) {
        nextItem.importWarnings = undefined
      }

      if ("ingredientId" in patch || "draftIngredientName" in patch) {
        nextItem.suggestedIngredientIds = undefined
      }

      if (
        patch.ingredientId &&
        patch.ingredientId !== currentItem.ingredientId
      ) {
        const ingredient = workspace.ingredients.find(
          (item) => item.id === patch.ingredientId
        )

        if (ingredient) {
          nextItem.unit = ingredient.unit
          const inventory = workspace.inventoryItems.find(
            (row) => row.ingredientId === ingredient.id
          )
          nextItem.unitPrice = patch.unitPrice ?? inventory?.costPerUnit ?? 0
          nextItem.useBranchCost = patch.unitPrice === undefined
          nextItem.draftIngredientName = undefined
        }
      }

      return {
        ...workspace,
        purchaseItems: workspace.purchaseItems.map((item) =>
          item.id === itemId ? nextItem : item
        ),
      }
    })
  }

  function addPurchaseItem() {
    updateActiveWorkspace((workspace) => {
      const billName =
        workspace.purchaseItems.at(-1)?.billName?.trim() || ""
      const nextItem = {
        id: `${workspace.branchId}-draft-${Date.now()}`,
        ingredientId: "",
        quantity: 0,
        unit: "",
        unitPrice: 0,
        billName,
      }

      return {
        ...workspace,
        purchaseItems: [...workspace.purchaseItems, nextItem],
      }
    })
  }

  function setReportDateRange(range: { from: Date; to: Date }) {
    const from = calendarDateKey(range.from)
    const to = calendarDateKey(range.to)

    setReportDateRangeKeys(
      from <= to ? { from, to } : { from: to, to: from }
    )
  }

  function addPurchaseBill() {
    updateActiveWorkspace((workspace) => ({
      ...workspace,
      purchaseItems: [
        ...workspace.purchaseItems,
        {
          id: `${workspace.branchId}-bill-${Date.now()}`,
          ingredientId: "",
          quantity: 0,
          unit: "",
          unitPrice: 0,
          billName: "",
        },
      ],
    }))
  }

  function addPurchaseItemToBill(billName: string) {
    updateActiveWorkspace((workspace) => {
      const nextItem = {
        id: `${workspace.branchId}-draft-${Date.now()}`,
        ingredientId: "",
        quantity: 0,
        unit: "",
        unitPrice: 0,
        billName,
      }
      const firstBillItemIndex = workspace.purchaseItems.findIndex(
        (item) => item.billName === billName
      )
      const purchaseItems = [...workspace.purchaseItems]

      if (firstBillItemIndex === -1) {
        purchaseItems.push(nextItem)
      } else {
        purchaseItems.splice(firstBillItemIndex, 0, nextItem)
      }

      return { ...workspace, purchaseItems }
    })
  }

  function renamePurchaseBill(currentName: string, nextName: string) {
    updateActiveWorkspace((workspace) => ({
      ...workspace,
      purchaseItems: workspace.purchaseItems.map((item) =>
        item.billName === currentName ? { ...item, billName: nextName } : item
      ),
    }))
  }

  function removePurchaseBill(billName: string) {
    updateActiveWorkspace((workspace) => ({
      ...workspace,
      purchaseItems: workspace.purchaseItems.filter(
        (item) => item.billName !== billName
      ),
    }))
  }

  function updateUsageItem(
    itemId: string,
    patch: Partial<Omit<UsageDraftItem, "id">>
  ) {
    updateActiveWorkspace((workspace) => ({
      ...workspace,
      usageItems: workspace.usageItems.map((item) => {
        if (item.id !== itemId) return item

        const nextItem = { ...item, ...patch }
        const changesIngredient =
          Object.prototype.hasOwnProperty.call(patch, "ingredientId") ||
          Object.prototype.hasOwnProperty.call(patch, "draftIngredientName")

        if (changesIngredient) {
          nextItem.suggestedIngredientIds = undefined
        }
        nextItem.importWarnings = undefined

        return nextItem
      }),
    }))
  }

  function addUsageItem() {
    updateActiveWorkspace((workspace) => {
      const batchId = workspace.usageItems[0]?.batchId ?? `${workspace.branchId}-usage-batch-${Date.now()}`
      const batchName = workspace.usageItems[0]?.batchName ?? ""

      return {
        ...workspace,
        usageItems: [
          {
            id: `${workspace.branchId}-usage-${Date.now()}`,
            ingredientId: "",
            quantity: 0,
            batchId,
            batchName,
            reason: workspace.usageItems[0]?.reason ?? "",
          },
          ...workspace.usageItems,
        ],
      }
    })
  }

  function addUsageBatch() {
    updateActiveWorkspace((workspace) => {
      const batchId = `${workspace.branchId}-usage-batch-${Date.now()}`

      return {
        ...workspace,
        usageItems: [
          ...workspace.usageItems,
          {
            id: `${batchId}-item-1`,
            ingredientId: "",
            quantity: 0,
            batchId,
            batchName: "",
            reason: "",
          },
        ],
      }
    })
  }

  function addUsageItemToBatch(batchId: string) {
    updateActiveWorkspace((workspace) => {
      const firstBatchItemIndex = workspace.usageItems.findIndex(
        (item) => (item.batchId ?? "legacy") === batchId
      )
      const existingItem = workspace.usageItems[firstBatchItemIndex]
      const nextItem: UsageDraftItem = {
        id: `${workspace.branchId}-usage-${Date.now()}`,
        ingredientId: "",
        quantity: 0,
        batchId,
        batchName: existingItem?.batchName ?? "",
        reason: existingItem?.reason ?? "",
        receiptImage: existingItem?.receiptImage,
        storedReceiptImage: existingItem?.storedReceiptImage,
      }
      const usageItems = [...workspace.usageItems]

      if (firstBatchItemIndex === -1) {
        usageItems.push(nextItem)
      } else {
        usageItems.splice(firstBatchItemIndex, 0, nextItem)
      }

      return { ...workspace, usageItems }
    })
  }

  function updateUsageBatchReason(batchId: string, reason: string) {
    updateActiveWorkspace((workspace) => ({
      ...workspace,
      usageItems: workspace.usageItems.map((item) =>
        (item.batchId ?? "legacy") === batchId ? { ...item, reason } : item
      ),
    }))
  }

  function renameUsageBatch(batchId: string, batchName: string) {
    updateActiveWorkspace((workspace) => ({
      ...workspace,
      usageItems: workspace.usageItems.map((item) =>
        (item.batchId ?? "legacy") === batchId ? { ...item, batchName } : item
      ),
    }))
  }

  function removeUsageBatch(batchId: string) {
    updateActiveWorkspace((workspace) => ({
      ...workspace,
      usageItems: workspace.usageItems.filter(
        (item) => (item.batchId ?? "legacy") !== batchId
      ),
    }))
  }

  function removeUsageItem(itemId: string) {
    updateActiveWorkspace((workspace) => ({
      ...workspace,
      usageItems: workspace.usageItems.filter((item) => item.id !== itemId),
    }))
  }

  function addSuggestedPurchaseItems() {
    if (lowStockItems.length === 0) {
      return false
    }

    updateActiveWorkspace((workspace) => {
      const existingIngredientIds = new Set(
        workspace.purchaseItems
          .map((item) => item.ingredientId)
          .filter(Boolean)
      )
      const suggestedItems = lowStockItems
        .filter((row) => !existingIngredientIds.has(row.ingredientId))
        .map((row, index) => ({
          id: `${workspace.branchId}-suggested-${Date.now()}-${index}`,
          ingredientId: row.ingredientId,
          quantity: roundQuantity(row.suggestedPurchaseQuantity),
          unit: row.ingredient.unit,
          unitPrice: row.costPerUnit,
          useBranchCost: true,
          billName:
            workspace.purchaseItems.at(-1)?.billName?.trim() || "",
        }))

      return {
        ...workspace,
        purchaseItems: [...workspace.purchaseItems, ...suggestedItems],
      }
    })

    return true
  }

  function removePurchaseItem(itemId: string) {
    updateActiveWorkspace((workspace) => ({
      ...workspace,
      purchaseItems: workspace.purchaseItems.filter((item) => item.id !== itemId),
    }))
  }

  async function importPurchaseText(
    text: string,
    mode: PurchaseTextImportMode
  ) {
    if (!currentMember || !activeBranchId) {
      return {
        ok: false as const,
        error: "ยังไม่ได้เข้าสู่ระบบหรือเลือกสาขา",
      }
    }

    if (!canEditPurchase) {
      return {
        ok: false as const,
        error: "บัญชีนี้ไม่มีสิทธิ์เพิ่มรายการซื้อ",
      }
    }

    const cleanText = text.trim()
    if (!cleanText) {
      return {
        ok: false as const,
        error: "กรุณากรอกรายการรวมอย่างน้อย 1 รายการ",
      }
    }

    const branchIdAtStart = activeBranchId
    const dateKeyAtStart = purchaseDateKey
    const draftNamesAtStart = draftPurchaseHistory.map(
      (purchase) => purchase.vendor
    )

    try {
      const imported = await importPurchaseTextMutation.mutateAsync({
        branchId: branchIdAtStart,
        text: cleanText,
        mode,
      })
      const currentContext = purchaseScanContextRef.current

      if (
        currentContext.branchId !== branchIdAtStart ||
        currentContext.dateKey !== dateKeyAtStart
      ) {
        const error =
          "มีการเปลี่ยนสาขาหรือวันที่ระหว่างประมวลผล กรุณาสร้างบิลจากรายการใหม่"
        setPurchaseTextImportError(error)
        return { ok: false as const, error }
      }

      let insertedBillName = "รายการรวม"
      let needsReviewCount = 0
      const now = Date.now()

      updateBranchWorkspace(branchIdAtStart, (workspace) => {
        insertedBillName = uniquePurchaseBillName("รายการรวม", [
          ...workspace.purchaseItems.map((item) => item.billName ?? ""),
          ...draftNamesAtStart,
        ])

        const nextItems = imported.items.map((item, index): PurchaseItem => {
          const needsReview =
            !item.ingredientId ||
            item.quantity <= 0 ||
            !item.unit.trim() ||
            item.unitPrice <= 0

          if (needsReview) needsReviewCount += 1

          return {
            id: `${branchIdAtStart}-text-import-${now}-${index}`,
            ingredientId: item.ingredientId ?? "",
            draftIngredientName: item.ingredientId ? undefined : item.rawName,
            suggestedIngredientIds: item.suggestions.map(
              (suggestion) => suggestion.ingredientId
            ),
            importWarnings: item.warnings,
            quantity: item.quantity,
            unit: item.unit,
            unitPrice: item.unitPrice,
            billName: insertedBillName,
          }
        })

        return {
          ...workspace,
          purchaseItems: [...workspace.purchaseItems, ...nextItems],
        }
      })

      return {
        ok: true as const,
        billName: insertedBillName,
        itemCount: imported.items.length,
        needsReviewCount,
        warnings: imported.warnings,
      }
    } catch (error) {
      const message = errorMessage(
        error,
        "ไม่สามารถสร้างบิลจากรายการรวมได้"
      )
      setPurchaseTextImportError(message)
      return { ok: false as const, error: message }
    }
  }

  function clearPurchaseTextImportError() {
    setPurchaseTextImportError("")
  }

  async function scanPurchaseImage(image: PurchaseScanImageInput) {
    if (!currentMember || !activeBranchId) {
      return {
        ok: false as const,
        error: "ยังไม่ได้เข้าสู่ระบบหรือเลือกสาขา",
      }
    }

    if (!canEditPurchase) {
      return {
        ok: false as const,
        error: "บัญชีนี้ไม่มีสิทธิ์สแกนบิล",
      }
    }

    const branchIdAtStart = activeBranchId
    const dateKeyAtStart = purchaseDateKey
    const draftNamesAtStart = draftPurchaseHistory.map(
      (purchase) => purchase.vendor
    )
    const hasDraftsAtStart = draftPurchaseHistory.length > 0

    try {
      const scan = await scanPurchaseMutation.mutateAsync({
        branchId: branchIdAtStart,
        image,
      })
      const currentContext = purchaseScanContextRef.current

      if (
        currentContext.branchId !== branchIdAtStart ||
        currentContext.dateKey !== dateKeyAtStart
      ) {
        const error = "มีการเปลี่ยนสาขาหรือวันที่ระหว่างสแกน กรุณาสแกนรูปใหม่"
        setPurchaseScanError(error)
        return { ok: false as const, error }
      }

      let insertedBillName = scan.billName
      let needsReviewCount = 0
      let dateWarning = ""
      const now = Date.now()

      updateBranchWorkspace(branchIdAtStart, (workspace) => {
        const hasExistingWork =
          workspace.purchaseItems.length > 0 || hasDraftsAtStart
        insertedBillName = uniquePurchaseBillName(scan.billName, [
          ...workspace.purchaseItems.map((item) => item.billName ?? ""),
          ...draftNamesAtStart,
        ])

        const nextItems = scan.items.map((item, index): PurchaseItem => {
          const needsReview =
            !item.ingredientId ||
            item.quantity <= 0 ||
            !item.unit.trim() ||
            item.unitPrice <= 0

          if (needsReview) {
            needsReviewCount += 1
          }

          return {
            id: `${branchIdAtStart}-scan-${now}-${index}`,
            ingredientId: item.ingredientId ?? "",
            draftIngredientName: item.ingredientId ? undefined : item.rawName,
            quantity: item.quantity,
            unit: item.unit,
            unitPrice: item.unitPrice,
            billName: insertedBillName,
            receiptImage: image,
          }
        })
        let nextPurchaseDate = workspace.purchaseDate

        if (scan.receiptDate && scan.receiptDate !== dateKeyAtStart) {
          const todayKey = bangkokDateKey(new Date())

          if (!hasExistingWork && scan.receiptDate <= todayKey) {
            nextPurchaseDate = new Date(`${scan.receiptDate}T12:00:00+07:00`)
          } else if (scan.receiptDate > todayKey) {
            dateWarning = `วันที่ในรูป ${scan.receiptDate} เป็นวันที่ในอนาคต ระบบจึงคงวันที่เดิมไว้`
          } else {
            dateWarning = `วันที่ในรูป ${scan.receiptDate} ไม่ตรงกับวันที่ที่เลือก ระบบคงวันที่เดิมไว้เพราะมีรายการอยู่แล้ว`
          }
        }

        return {
          ...workspace,
          purchaseDate: nextPurchaseDate,
          purchaseItems: [...workspace.purchaseItems, ...nextItems],
        }
      })

      return {
        ok: true as const,
        billName: insertedBillName,
        itemCount: scan.items.length,
        needsReviewCount,
        dateWarning,
        warnings: scan.warnings,
      }
    } catch (error) {
      const message = errorMessage(error, "ไม่สามารถอ่านข้อความจากรูปได้")
      setPurchaseScanError(message)
      return { ok: false as const, error: message }
    }
  }

  function clearPurchaseScanError() {
    setPurchaseScanError("")
  }

  async function importUsageText(
    text: string,
    mode: UsageTextImportMode
  ) {
    if (!currentMember || !activeBranchId) {
      return {
        ok: false as const,
        error: "ยังไม่ได้เข้าสู่ระบบหรือเลือกสาขา",
      }
    }

    if (!canEditUsage) {
      return {
        ok: false as const,
        error: "บัญชีนี้ไม่มีสิทธิ์เพิ่มรายการของใช้ไป",
      }
    }

    const cleanText = text.trim()
    if (!cleanText) {
      return {
        ok: false as const,
        error: "กรุณากรอกรายการรวมอย่างน้อย 1 รายการ",
      }
    }

    const branchIdAtStart = activeBranchId
    const dateKeyAtStart = usageDateKey

    try {
      const imported = await importUsageTextMutation.mutateAsync({
        branchId: branchIdAtStart,
        text: cleanText,
        mode,
      })
      const currentContext = usageScanContextRef.current

      if (
        currentContext.branchId !== branchIdAtStart ||
        currentContext.dateKey !== dateKeyAtStart
      ) {
        const error =
          "มีการเปลี่ยนสาขาหรือวันที่ระหว่างประมวลผล กรุณาสร้างรอบจากรายการใหม่"
        setUsageTextImportError(error)
        return { ok: false as const, error }
      }

      let batchName = "รายการรวม"
      const batchId = `${branchIdAtStart}-usage-text-import-${Date.now()}`
      const now = Date.now()
      let needsReviewCount = 0
      let overStockCount = 0

      updateBranchWorkspace(branchIdAtStart, (workspace) => {
        batchName = uniquePurchaseBillName(
          "รายการรวม",
          workspace.usageItems.map((item) => item.batchName ?? "")
        )

        const nextItems = imported.items.map((item, index): UsageDraftItem => {
          if (!item.ingredientId || item.quantity <= 0 || !item.unit.trim()) {
            needsReviewCount += 1
          }

          return {
            id: `${batchId}-item-${now}-${index}`,
            ingredientId: item.ingredientId ?? "",
            draftIngredientName: item.ingredientId ? undefined : item.rawName,
            suggestedIngredientIds: item.suggestions.map(
              (suggestion) => suggestion.ingredientId
            ),
            importWarnings: item.warnings,
            quantity: item.quantity,
            batchId,
            batchName,
            reason: "",
          }
        })
        const usageByIngredientId = new Map<string, number>()

        for (const item of [...workspace.usageItems, ...nextItems]) {
          if (!item.ingredientId || item.quantity <= 0) continue
          usageByIngredientId.set(
            item.ingredientId,
            roundQuantity(
              (usageByIngredientId.get(item.ingredientId) ?? 0) + item.quantity
            )
          )
        }

        overStockCount = nextItems.filter((item) => {
          if (!item.ingredientId || item.quantity <= 0) return false
          const inventory = inventoryRowByIngredientId.get(item.ingredientId)

          return (
            !inventory ||
            (usageByIngredientId.get(item.ingredientId) ?? 0) > inventory.onHand
          )
        }).length

        return {
          ...workspace,
          usageItems: [...workspace.usageItems, ...nextItems],
        }
      })

      return {
        ok: true as const,
        batchId,
        batchName,
        itemCount: imported.items.length,
        needsReviewCount,
        overStockCount,
        warnings: imported.warnings,
      }
    } catch (error) {
      const message = errorMessage(
        error,
        "ไม่สามารถสร้างรอบจากรายการรวมได้"
      )
      setUsageTextImportError(message)
      return { ok: false as const, error: message }
    }
  }

  function clearUsageTextImportError() {
    setUsageTextImportError("")
  }

  async function scanUsageImage(image: PurchaseScanImageInput) {
    if (!currentMember || !activeBranchId) {
      return {
        ok: false as const,
        error: "ยังไม่ได้เข้าสู่ระบบหรือเลือกสาขา",
      }
    }

    if (!canEditUsage) {
      return {
        ok: false as const,
        error: "บัญชีนี้ไม่มีสิทธิ์สแกนรายการของใช้ไป",
      }
    }

    const branchIdAtStart = activeBranchId
    const dateKeyAtStart = usageDateKey
    const batchNamesAtStart = Array.from(
      new Set(usageItems.map((item) => item.batchName?.trim() ?? ""))
    )

    try {
      const scan = await scanUsageMutation.mutateAsync({
        branchId: branchIdAtStart,
        image,
      })
      const currentContext = usageScanContextRef.current

      if (
        currentContext.branchId !== branchIdAtStart ||
        currentContext.dateKey !== dateKeyAtStart
      ) {
        const error = "มีการเปลี่ยนสาขาหรือวันที่ระหว่างสแกน กรุณาสแกนรูปใหม่"
        setUsageScanError(error)
        return { ok: false as const, error }
      }

      const batchName = uniquePurchaseBillName(scan.billName, batchNamesAtStart)
      const batchId = `${branchIdAtStart}-usage-scan-${Date.now()}`
      const now = Date.now()
      let needsReviewCount = 0
      let overStockCount = 0
      let dateWarning = ""

      for (const item of scan.items) {
        if (!item.ingredientId || item.quantity <= 0) {
          needsReviewCount += 1
          continue
        }

        const inventory = inventoryRowByIngredientId.get(item.ingredientId)

        if (!inventory || item.quantity > inventory.onHand) {
          overStockCount += 1
        }
      }

      updateBranchWorkspace(branchIdAtStart, (workspace) => {
        let nextUsageDate = workspace.usageDate

        if (scan.receiptDate && scan.receiptDate !== dateKeyAtStart) {
          const todayKey = bangkokDateKey(new Date())

          if (workspace.usageItems.length === 0 && scan.receiptDate <= todayKey) {
            nextUsageDate = new Date(`${scan.receiptDate}T12:00:00+07:00`)
          } else if (scan.receiptDate > todayKey) {
            dateWarning = `วันที่ในรูป ${scan.receiptDate} เป็นวันที่ในอนาคต ระบบจึงคงวันที่เดิมไว้`
          } else {
            dateWarning = `วันที่ในรูป ${scan.receiptDate} ไม่ตรงกับวันที่ที่เลือก ระบบคงวันที่เดิมไว้เพราะมีรายการอยู่แล้ว`
          }
        }

        const nextItems = scan.items.map((item, index): UsageDraftItem => ({
          id: `${batchId}-item-${now}-${index}`,
          ingredientId: item.ingredientId ?? "",
          draftIngredientName: item.ingredientId ? undefined : item.rawName,
          quantity: item.quantity,
          batchId,
          batchName,
          reason: "สแกนจากบิล",
          receiptImage: image,
        }))

        return {
          ...workspace,
          usageDate: nextUsageDate,
          usageItems: [...workspace.usageItems, ...nextItems],
        }
      })

      return {
        ok: true as const,
        batchId,
        batchName,
        itemCount: scan.items.length,
        needsReviewCount,
        overStockCount,
        dateWarning,
        warnings: scan.warnings,
      }
    } catch (error) {
      const message = errorMessage(error, "ไม่สามารถอ่านข้อความจากรูปได้")
      setUsageScanError(message)
      return { ok: false as const, error: message }
    }
  }

  function clearUsageScanError() {
    setUsageScanError("")
  }

  async function uploadReceiptImagesForBills(
    branchId: string,
    bills: ReturnType<typeof groupPurchaseItemsByBill>
  ) {
    const uploadedBills = [] as ReturnType<typeof groupPurchaseItemsByBill>

    for (const bill of bills) {
      if (bill.storedReceiptImage || !bill.receiptImage) {
        uploadedBills.push(bill)
        continue
      }

      const storedReceiptImage = await uploadPurchaseReceiptMutation.mutateAsync({
        branchId,
        image: bill.receiptImage,
      })
      const uploadedBill = { ...bill, storedReceiptImage }
      uploadedBills.push(uploadedBill)
      updateBranchWorkspace(branchId, (workspace) => ({
        ...workspace,
        purchaseItems: workspace.purchaseItems.map((item) =>
          item.billName === bill.name
            ? { ...item, storedReceiptImage }
            : item
        ),
      }))
    }

    return uploadedBills
  }

  async function uploadReceiptImagesForUsageGroups(
    branchId: string,
    groups: UsageDraftGroup[]
  ) {
    const uploadedGroups: UsageDraftGroup[] = []

    for (const group of groups) {
      if (group.storedReceiptImage || !group.receiptImage) {
        uploadedGroups.push(group)
        continue
      }

      const storedReceiptImage = await uploadUsageReceiptMutation.mutateAsync({
        branchId,
        image: group.receiptImage,
      })
      uploadedGroups.push({ ...group, storedReceiptImage })
      updateBranchWorkspace(branchId, (workspace) => ({
        ...workspace,
        usageItems: workspace.usageItems.map((item) =>
          (item.batchId ?? "legacy") === group.batchId
            ? { ...item, storedReceiptImage }
            : item
        ),
      }))
    }

    return uploadedGroups
  }

  function beginPurchaseDraftEdit(purchaseId: string): ActionResult {
    if (!currentMember || !activeBranchId) {
      return {
        ok: false,
        error: "ยังไม่ได้เข้าสู่ระบบหรือเลือกสาขา",
      }
    }

    if (!canEditPurchase) {
      return {
        ok: false,
        error: "บัญชีนี้ไม่มีสิทธิ์แก้ไขฉบับร่างของมาเพิ่ม",
      }
    }

    if (purchaseItems.length > 0 && editingPurchaseDraftId !== purchaseId) {
      return {
        ok: false,
        error: "กรุณาบันทึกหรือล้างรายการที่กำลังกรอกก่อนแก้ไขฉบับร่าง",
      }
    }

    const purchase = draftPurchaseHistory.find(
      (item) => item.id === purchaseId
    )

    if (!purchase) {
      return { ok: false, error: "ไม่พบฉบับร่างที่ต้องการแก้ไข" }
    }

    updateActiveWorkspace((workspace) => ({
      ...workspace,
      purchaseDate: new Date(purchase.purchasedAt),
      purchaseItems: purchase.items.map((item) => ({
        id: `draft-edit-${item.id}`,
        ingredientId: item.ingredientId,
        quantity: item.quantity,
        unit: item.unit,
        unitPrice: item.unitPrice,
        billName: purchase.vendor,
      })),
      editingPurchaseDraftId: purchase.id,
    }))

    return { ok: true }
  }

  function cancelPurchaseDraftEdit() {
    if (!editingPurchaseDraftId) {
      return
    }

    updateActiveWorkspace((workspace) => ({
      ...workspace,
      purchaseItems: [],
      editingPurchaseDraftId: null,
    }))
  }

  async function persistEditingPurchaseDraft(items: PurchaseItem[]) {
    if (!editingPurchaseDraftId) {
      return
    }

    const bills = groupPurchaseItemsByBill(items)

    if (bills.length !== 1) {
      throw new Error("ฉบับร่างหนึ่งรายการต้องมีชื่อบิลเดียว")
    }

    const bill = bills[0]
    const purchaseTimestamp = purchaseTimestampForSelectedDate(purchaseDate)

    await updatePurchaseDraftMutation.mutateAsync({
      branchId: activeBranchId,
      purchaseId: editingPurchaseDraftId,
      purchaseDate: purchaseTimestamp.toISOString(),
      name: bill.name,
      items: bill.items,
    })
    await queryClient.invalidateQueries({
      queryKey: ["easyreceipt", "purchases", activeBranchId],
    })
  }

  async function savePurchaseDraft(): Promise<ActionResult> {
    if (!currentMember || !activeBranchId) {
      return {
        ok: false,
        error: "ยังไม่ได้เข้าสู่ระบบหรือเลือกสาขา",
      }
    }

    if (!canEditPurchase) {
      return {
        ok: false,
        error: "บัญชีนี้ไม่มีสิทธิ์บันทึกของมาเพิ่ม",
      }
    }

    if (purchaseItems.some((item) => !isPurchaseItemComplete(item))) {
      return {
        ok: false,
        error: "กรุณากรอกชื่อบิล วัตถุดิบ ปริมาณ หน่วย และราคาต่อหน่วยให้ครบทุกแถว",
      }
    }

    const items = purchaseItems.filter(
      (item) => item.ingredientId && item.quantity > 0
    )
    if (items.length === 0) {
      return {
        ok: false,
        error: "กรุณาเพิ่มรายการวัตถุดิบอย่างน้อย 1 รายการ",
      }
    }

    if (items.some((item) => !item.billName?.trim())) {
      return {
        ok: false,
        error: "กรุณาระบุชื่อบิลให้ครบทุกรายการ",
      }
    }

    try {
      if (editingPurchaseDraftId) {
        await persistEditingPurchaseDraft(items)
        updateActiveWorkspace((workspace) => ({
          ...workspace,
          purchaseItems: [],
          editingPurchaseDraftId: null,
        }))

        return { ok: true }
      }

      const purchaseTimestamp = purchaseTimestampForSelectedDate(purchaseDate)
      const bills = await uploadReceiptImagesForBills(
        activeBranchId,
        groupPurchaseItemsByBill(items)
      )

      await createPurchaseMutation.mutateAsync({
        branchId: activeBranchId,
        input: {
          purchaseDate: purchaseTimestamp.toISOString(),
          status: "draft",
          bills: bills.map((bill) => ({
            ...bill,
            receiptImage: bill.storedReceiptImage,
          })),
        },
      })
      updateActiveWorkspace((workspace) => ({
        ...workspace,
        purchaseItems: [],
      }))
      await queryClient.invalidateQueries({
        queryKey: purchasesQueryKey(activeBranchId, purchaseDateKey),
      })

      return { ok: true }
    } catch (error) {
      const message = errorMessage(error, "ไม่สามารถบันทึกฉบับร่างได้")
      setPurchaseMutationError(message)

      return { ok: false, error: message }
    }
  }

  async function deletePurchaseDraft(purchaseId: string): Promise<ActionResult> {
    if (!currentMember || !activeBranchId) {
      return {
        ok: false,
        error: "ยังไม่ได้เข้าสู่ระบบหรือเลือกสาขา",
      }
    }

    try {
      if (!canEditPurchase) {
        return {
          ok: false,
          error: "บัญชีนี้ไม่มีสิทธิ์ลบฉบับร่างของมาเพิ่ม",
        }
      }

      await deletePurchaseDraftMutation.mutateAsync({
        branchId: activeBranchId,
        purchaseId,
      })
      if (editingPurchaseDraftId === purchaseId) {
        updateActiveWorkspace((workspace) => ({
          ...workspace,
          purchaseItems: [],
          editingPurchaseDraftId: null,
        }))
      }
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: purchasesQueryKey(activeBranchId, purchaseDateKey),
        }),
        queryClient.invalidateQueries({
          queryKey: dashboardQueryKey(activeBranchId),
        }),
      ])

      return { ok: true }
    } catch (error) {
      const message = errorMessage(error, "ไม่สามารถลบฉบับร่างได้")
      setPurchaseMutationError(message)

      return { ok: false, error: message }
    }
  }

  async function deletePurchaseDraftItem(
    purchaseId: string,
    itemId: string
  ): Promise<ActionResult> {
    if (!currentMember || !activeBranchId) {
      return {
        ok: false,
        error: "ยังไม่ได้เข้าสู่ระบบหรือเลือกสาขา",
      }
    }

    try {
      if (!canEditPurchase) {
        return {
          ok: false,
          error: "บัญชีนี้ไม่มีสิทธิ์ลบรายการของมาเพิ่ม",
        }
      }

      await deletePurchaseDraftItemMutation.mutateAsync({
        branchId: activeBranchId,
        purchaseId,
        itemId,
      })
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: purchasesQueryKey(activeBranchId, purchaseDateKey),
        }),
        queryClient.invalidateQueries({
          queryKey: dashboardQueryKey(activeBranchId),
        }),
      ])

      return { ok: true }
    } catch (error) {
      const message = errorMessage(error, "ไม่สามารถลบรายการฉบับร่างได้")
      setPurchaseMutationError(message)

      return { ok: false, error: message }
    }
  }

  async function deleteSavedPurchase(
    purchaseId: string
  ): Promise<ActionResult> {
    if (!currentMember || !activeBranchId) {
      return {
        ok: false,
        error: "ยังไม่ได้เข้าสู่ระบบหรือเลือกสาขา",
      }
    }

    if (!canDeletePurchaseRecords) {
      return {
        ok: false,
        error: "บัญชีนี้ไม่มีสิทธิ์แก้ไขหรือลบบันทึกของมาเพิ่ม",
      }
    }

    try {
      await deleteSavedPurchaseMutation.mutateAsync({
        branchId: activeBranchId,
        purchaseId,
      })
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: purchasesQueryKey(activeBranchId, purchaseDateKey),
        }),
        queryClient.invalidateQueries({
          queryKey: ["easyreceipt", "inventory"],
        }),
        queryClient.invalidateQueries({
          queryKey: dashboardQueryKey(activeBranchId),
        }),
        queryClient.invalidateQueries({
          queryKey: notificationsQueryKey(activeBranchId),
        }),
        queryClient.invalidateQueries({ queryKey: reportsQueryKey }),
      ])

      return { ok: true }
    } catch (error) {
      const message = errorMessage(error, "ไม่สามารถลบบิลซื้อเข้าได้")
      setPurchaseMutationError(message)

      return { ok: false, error: message }
    }
  }

  async function deleteSavedUsageBatch(
    movementIds: string[]
  ): Promise<ActionResult> {
    if (!currentMember || !activeBranchId) {
      return {
        ok: false,
        error: "ยังไม่ได้เข้าสู่ระบบหรือเลือกสาขา",
      }
    }

    if (!canDeleteUsageRecords) {
      return {
        ok: false,
        error: "บัญชีนี้ไม่มีสิทธิ์แก้ไขหรือลบบันทึกของใช้ไป",
      }
    }

    if (movementIds.length === 0) {
      return {
        ok: false,
        error: "ไม่พบรายการของใช้ไปที่ต้องการลบ",
      }
    }

    try {
      await deleteUsageBatchMutation.mutateAsync({
        branchId: activeBranchId,
        movementIds,
      })
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: usageMovementsQueryKey(activeBranchId, usageDateKey),
        }),
        queryClient.invalidateQueries({
          queryKey: inventoryQueryKey(activeBranchId),
        }),
        queryClient.invalidateQueries({
          queryKey: dashboardQueryKey(activeBranchId),
        }),
        queryClient.invalidateQueries({
          queryKey: notificationsQueryKey(activeBranchId),
        }),
        queryClient.invalidateQueries({ queryKey: reportsQueryKey }),
      ])

      return { ok: true }
    } catch (error) {
      const message = errorMessage(error, "ไม่สามารถลบรอบของใช้ไปได้")
      setInventoryMutationError(message)

      return { ok: false, error: message }
    }
  }

  async function submitPurchase(): Promise<ActionResult> {
    if (!currentMember || !activeBranchId) {
      return {
        ok: false,
        error: "ยังไม่ได้เข้าสู่ระบบหรือเลือกสาขา",
      }
    }

    if (!canEditPurchase) {
      return {
        ok: false,
        error: "บัญชีนี้ไม่มีสิทธิ์บันทึกของมาเพิ่ม",
      }
    }

    if (purchaseItems.some((item) => !isPurchaseItemComplete(item))) {
      return {
        ok: false,
        error: "กรุณากรอกชื่อบิล วัตถุดิบ ปริมาณ หน่วย และราคาต่อหน่วยให้ครบทุกแถว",
      }
    }

    const items = purchaseItems.filter(
      (item) => item.ingredientId && item.quantity > 0
    )
    const draftBills = draftPurchaseHistory.map((purchase) => ({
      name: purchase.vendor.trim() || "ไม่ระบุชื่อบิล",
      draftPurchaseIds: [purchase.id],
      items: [] as PurchaseItem[],
    }))

    if (items.length === 0 && draftBills.length === 0) {
      return {
        ok: false,
        error: "กรุณาเพิ่มรายการวัตถุดิบอย่างน้อย 1 รายการ",
      }
    }

    if (items.some((item) => !item.billName?.trim())) {
      return {
        ok: false,
        error: "กรุณาระบุชื่อบิลให้ครบทุกรายการ",
      }
    }

    if (purchaseBudgetStatus.isOverBudget) {
      return {
        ok: false,
        error: "งบประมาณรายวันของสาขาไม่เพียงพอ",
      }
    }

    try {
      const purchaseTimestamp = purchaseTimestampForSelectedDate(purchaseDate)
      if (editingPurchaseDraftId) {
        await persistEditingPurchaseDraft(items)
      }
      const newBills = editingPurchaseDraftId
        ? []
        : await uploadReceiptImagesForBills(
            activeBranchId,
            groupPurchaseItemsByBill(items)
          )

      await createPurchaseMutation.mutateAsync({
        branchId: activeBranchId,
        input: {
          purchaseDate: purchaseTimestamp.toISOString(),
          status: "saved",
          bills: [
            ...draftBills,
            ...newBills.map((bill) => ({
              ...bill,
              receiptImage: bill.storedReceiptImage,
            })),
          ],
        },
      })
      updateActiveWorkspace((workspace) => ({
        ...workspace,
        purchaseItems: [],
        editingPurchaseDraftId: null,
        purchaseOrderDraftItems: [],
        purchaseOrderDraftSavedAt: null,
      }))
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: purchasesQueryKey(activeBranchId, purchaseDateKey),
        }),
        queryClient.invalidateQueries({
          queryKey: inventoryQueryKey(activeBranchId),
        }),
        queryClient.invalidateQueries({
          queryKey: dashboardQueryKey(activeBranchId),
        }),
        queryClient.invalidateQueries({
          queryKey: notificationsQueryKey(activeBranchId),
        }),
        queryClient.invalidateQueries({ queryKey: reportsQueryKey }),
      ])

      return { ok: true }
    } catch (error) {
      const message = errorMessage(error, "ไม่สามารถบันทึกใบซื้อได้")
      setPurchaseMutationError(message)

      return { ok: false, error: message }
    }
  }

  async function updateBranchBudget(
    branchId: string,
    dailyPurchaseBudget: number | null
  ): Promise<ActionResult> {
    if (!currentMember || !branchId) {
      return {
        ok: false,
        error: "ยังไม่ได้เข้าสู่ระบบหรือเลือกสาขา",
      }
    }

    if (!canManageBranchBudget) {
      return {
        ok: false,
        error: "บัญชีนี้ไม่มีสิทธิ์ตั้งงบประมาณสาขา",
      }
    }

    const normalizedBudget =
      dailyPurchaseBudget === null ? null : Math.max(roundMoney(dailyPurchaseBudget), 0)

    try {
      await updateBranchBudgetMutation.mutateAsync({
        branchId,
        dailyPurchaseBudget: normalizedBudget,
      })

      return { ok: true }
    } catch (error) {
      return {
        ok: false,
        error: errorMessage(error, "ไม่สามารถบันทึกงบประมาณสาขาได้"),
      }
    }
  }

  async function createBranch(input: CreateBranchApiInput): Promise<ActionResult> {
    if (!canManageBranches) {
      return { ok: false, error: "เฉพาะ Owner เท่านั้นที่เพิ่มสาขาได้" }
    }

    const code = input.code.trim().toUpperCase()
    const name = input.name.trim()
    const location = input.location.trim()

    if (!/^[A-Z0-9_-]{1,20}$/.test(code)) {
      return {
        ok: false,
        error: "รหัสสาขาต้องเป็นตัวอักษรอังกฤษ ตัวเลข _ หรือ - ไม่เกิน 20 ตัว",
      }
    }

    if (!name || !location) {
      return { ok: false, error: "กรุณากรอกชื่อสาขาและที่ตั้งให้ครบ" }
    }

    try {
      await createBranchMutation.mutateAsync({ code, name, location })
      return { ok: true }
    } catch (error) {
      return { ok: false, error: errorMessage(error, "ไม่สามารถเพิ่มสาขาได้") }
    }
  }

  async function updateBranchDetails(
    branchId: string,
    input: UpdateBranchApiInput
  ): Promise<ActionResult> {
    if (!canManageBranches) {
      return { ok: false, error: "เฉพาะ Owner เท่านั้นที่แก้ไขสาขาได้" }
    }

    const name = input.name.trim()
    const location = input.location.trim()
    if (!name || !location) {
      return { ok: false, error: "กรุณากรอกชื่อสาขาและที่ตั้งให้ครบ" }
    }

    try {
      await updateBranchMutation.mutateAsync({ branchId, input: { name, location } })
      return { ok: true }
    } catch (error) {
      return { ok: false, error: errorMessage(error, "ไม่สามารถแก้ไขสาขาได้") }
    }
  }

  async function deactivateBranch(branchId: string): Promise<ActionResult> {
    if (!canManageBranches) {
      return { ok: false, error: "เฉพาะ Owner เท่านั้นที่ปิดใช้งานสาขาได้" }
    }

    try {
      await deactivateBranchMutation.mutateAsync(branchId)
      return { ok: true }
    } catch (error) {
      return {
        ok: false,
        error: errorMessage(error, "ไม่สามารถปิดใช้งานสาขาได้"),
      }
    }
  }

  async function restoreBranch(branchId: string): Promise<ActionResult> {
    if (!canManageBranches) {
      return { ok: false, error: "เฉพาะ Owner เท่านั้นที่เปิดใช้งานสาขาได้" }
    }

    try {
      await restoreBranchMutation.mutateAsync(branchId)
      return { ok: true }
    } catch (error) {
      return {
        ok: false,
        error: errorMessage(error, "ไม่สามารถเปิดใช้งานสาขาได้"),
      }
    }
  }

  async function addIngredientFromPurchase(
    input: NewIngredientFromPurchaseInput
  ) {
    const name = input.name.trim()
    const unit = input.unit.trim() || "กก."
    const unitPrice = Math.max(input.unitPrice, 0)
    const supplier = input.supplier?.trim() || "ยังไม่ระบุ"

    if (!name || !activeBranchId) {
      return null
    }

    const existingIngredient = ingredientList.find(
      (ingredient) =>
        normalizeLookup(ingredient.name) === normalizeLookup(name) &&
        normalizeLookup(ingredient.unit) === normalizeLookup(unit)
    )

    if (existingIngredient) {
      return existingIngredient
    }

    if (!canEditPurchase) {
      return null
    }

    try {
      const row = await createIngredientMutation.mutateAsync({
        branchId: activeBranchId,
        input: { name, unit, unitPrice, supplier },
      })

      return row.ingredient
    } catch {
      return null
    }
  }

  async function updateInventoryItem(input: InventoryEditInput) {
    const name = input.name.trim()
    const unit = input.unit.trim() || "กก."

    if (!name) {
      return {
        ok: false,
        error: "กรุณากรอกชื่อวัตถุดิบ",
      }
    }

    if (!currentMember || !activeBranchId) {
      return {
        ok: false,
        error: "ยังไม่ได้เข้าสู่ระบบหรือเลือกสาขา",
      }
    }

    if (!canEditInventory) {
      return {
        ok: false,
        error: "บัญชีนี้ไม่มีสิทธิ์แก้ไขคลังวัตถุดิบ",
      }
    }

    try {
      await updateInventoryMutation.mutateAsync({
        branchId: activeBranchId,
        ingredientId: input.ingredientId,
        input: {
          catalog: canManageIngredientCatalog
            ? {
                name,
                category: input.category.trim() || "วัตถุดิบ",
                unit,
                defaultPrice: Math.max(input.defaultPrice, 0),
                supplier: input.supplier.trim() || "-",
              }
            : undefined,
          inventory: {
            onHand: input.onHand,
            reorderPoint: Math.max(input.reorderPoint, 0),
            costPerUnit: Math.max(input.costPerUnit, 0),
          },
        },
      })

      return { ok: true }
    } catch (error) {
      return {
        ok: false,
        error: errorMessage(error, "ไม่สามารถบันทึกข้อมูลคลังวัตถุดิบได้"),
      }
    }
  }

  async function deleteInventoryItem(
    ingredientId: string
  ): Promise<ActionResult> {
    if (!currentMember || !activeBranchId) {
      return {
        ok: false,
        error: "ยังไม่ได้เข้าสู่ระบบหรือเลือกสาขา",
      }
    }

    if (!canEditInventory) {
      return {
        ok: false,
        error: "บัญชีนี้ไม่มีสิทธิ์ลบรายการคลังวัตถุดิบ",
      }
    }

    if (!inventoryList.some((item) => item.ingredientId === ingredientId)) {
      return {
        ok: false,
        error: "ไม่พบรายการวัตถุดิบในคลังสาขานี้",
      }
    }

    try {
      await deleteInventoryMutation.mutateAsync({
        branchId: activeBranchId,
        ingredientId,
      })

      return { ok: true }
    } catch (error) {
      const message = errorMessage(
        error,
        "ไม่สามารถลบวัตถุดิบออกจากคลังได้"
      )
      setInventoryMutationError(message)

      return { ok: false, error: message }
    }
  }

  async function recordStockOut(input: StockOutInput): Promise<ActionResult> {
    if (!currentMember || !activeBranchId) {
      return {
        ok: false,
        error: "ยังไม่ได้เข้าสู่ระบบหรือเลือกสาขา",
      }
    }

    if (!canEditInventory) {
      return {
        ok: false,
        error: "บัญชีนี้ไม่มีสิทธิ์ตัดสต็อก",
      }
    }

    const item = inventoryRowByIngredientId.get(input.ingredientId)
    const quantity = Math.max(input.quantity, 0)

    if (!item) {
      return {
        ok: false,
        error: "กรุณาเลือกวัตถุดิบ",
      }
    }

    if (quantity <= 0 || quantity > item.onHand) {
      return {
        ok: false,
        error: "จำนวนที่ตัดต้องมากกว่า 0 และไม่เกินคงเหลือ",
      }
    }

    if (!input.reason.trim()) {
      return {
        ok: false,
        error: "กรุณาระบุเหตุผล",
      }
    }

    if (!input.photo.name || !input.photo.dataUrl) {
      return {
        ok: false,
        error: "กรุณาอัปโหลดรูปประกอบ",
      }
    }

    try {
      await createStockOutMutation.mutateAsync({
        branchId: activeBranchId,
        input: {
          ...input,
          quantity,
          reason: input.reason.trim(),
        },
      })

      return { ok: true }
    } catch (error) {
      return {
        ok: false,
        error: errorMessage(error, "ไม่สามารถตัดสต็อกได้"),
      }
    }
  }

  async function submitUsageDraft(): Promise<ActionResult> {
    if (!currentMember || !activeBranchId) {
      return {
        ok: false,
        error: "ยังไม่ได้เข้าสู่ระบบหรือเลือกสาขา",
      }
    }

    if (!canEditUsage) {
      return {
        ok: false,
        error: "บัญชีนี้ไม่มีสิทธิ์ตัดคลังวัตถุดิบ",
      }
    }

    const groupsByBatchId = new Map<string, UsageDraftItem[]>()

    for (const item of usageItems) {
      const batchId = item.batchId ?? "legacy"
      groupsByBatchId.set(batchId, [...(groupsByBatchId.get(batchId) ?? []), item])
    }

    const groups: UsageDraftGroup[] = Array.from(
      groupsByBatchId,
      ([batchId, items]) => ({
        batchId,
        name: items[0]?.batchName?.trim() ?? "",
        reason: items[0]?.reason?.trim() ?? "",
        receiptImage: items.find((item) => item.receiptImage)?.receiptImage,
        storedReceiptImage: items.find((item) => item.storedReceiptImage)
          ?.storedReceiptImage,
        items: items
          .map((item) => ({
            ingredientId: item.ingredientId,
            quantity: Math.max(item.quantity, 0),
          }))
          .filter((item) => item.ingredientId && item.quantity > 0),
      })
    )

    if (groups.length === 0 || groups.some((group) => group.items.length === 0)) {
      return {
        ok: false,
        error: "กรุณาเพิ่มรายการของใช้ไปให้ครบทุกรอบ",
      }
    }

    if (groups.some((group) => !group.name)) {
      return {
        ok: false,
        error: "กรุณาระบุชื่อให้ครบทุกรอบ",
      }
    }

    if (groups.some((group) => !group.reason)) {
      return {
        ok: false,
        error: "กรุณาระบุเหตุผลรวมให้ครบทุกรอบ",
      }
    }

    const quantityByIngredientId = new Map<string, number>()

    for (const item of groups.flatMap((group) => group.items)) {
      quantityByIngredientId.set(
        item.ingredientId,
        roundQuantity(
          (quantityByIngredientId.get(item.ingredientId) ?? 0) + item.quantity
        )
      )
    }

    for (const ingredientId of quantityByIngredientId.keys()) {
      const inventoryRow = inventoryRowByIngredientId.get(ingredientId)

      if (!inventoryRow) {
        return {
          ok: false,
          error: "กรุณาเลือกวัตถุดิบให้ครบทุกแถว",
        }
      }
    }

    try {
      const usageTimestamp = purchaseTimestampForSelectedDate(usageDate)
      const uploadedGroups = await uploadReceiptImagesForUsageGroups(
        activeBranchId,
        groups
      )

      await createUsageMutation.mutateAsync({
        branchId: activeBranchId,
        input: {
          occurredAt: usageTimestamp.toISOString(),
          groups: uploadedGroups.map((group) => ({
            batchId: group.batchId,
            name: group.name,
            reason: group.reason,
            receiptImage: group.storedReceiptImage,
            items: group.items,
          })),
        },
      })
      updateActiveWorkspace((workspace) => ({
        ...workspace,
        usageItems: [],
      }))

      return { ok: true }
    } catch (error) {
      return {
        ok: false,
        error: errorMessage(error, "ไม่สามารถบันทึกของใช้ไปได้"),
      }
    }
  }

  async function clearBranchStock(branchId: string, revision: string) {
    try {
      return await apiClearStock(branchId, revision)
    } finally {
      void Promise.allSettled([
        refreshRecipeAndInventory(branchId),
        queryClient.invalidateQueries({ queryKey: notificationsQueryKey(branchId) }),
      ])
    }
  }

  async function refreshStockCheckInventory(branchId: string) {
    await queryClient.invalidateQueries({ queryKey: inventoryQueryKey(branchId) })
  }

  async function submitStockCheck(branchId: string, input: StockCheckSaveInput) {
    const result = await apiSaveStockCheck(branchId, input)
    // A failed refresh must not turn an already committed save into a failure.
    void Promise.allSettled([
      refreshStockCheckInventory(branchId),
      queryClient.invalidateQueries({ queryKey: dashboardQueryKey(branchId) }),
      queryClient.invalidateQueries({ queryKey: recipesQueryKey(branchId) }),
      queryClient.invalidateQueries({ queryKey: ["easyreceipt", "stock-checks"] }),
    ])
    return result
  }

  async function refreshRecipeAndInventory(branchId: string) {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: recipesQueryKey(branchId) }),
      queryClient.invalidateQueries({ queryKey: inventoryQueryKey(branchId) }),
      queryClient.invalidateQueries({ queryKey: dashboardQueryKey(branchId) }),
      queryClient.invalidateQueries({ queryKey: reportsQueryKey }),
    ])
  }

  function recipeAuthError(): ActionResult | null {
    if (!currentMember || !activeBranchId) {
      return {
        ok: false,
        error: "ยังไม่ได้เข้าสู่ระบบหรือเลือกสาขา",
      }
    }

    if (!canEditRecipes) {
      return {
        ok: false,
        error: "บัญชีนี้ไม่มีสิทธิ์เพิ่ม ลบ หรือแก้ไขสูตรอาหาร",
      }
    }

    return null
  }

  async function addRecipe(input: RecipeFormInput): Promise<ActionResult> {
    const authError = recipeAuthError()
    const normalizedInput = normalizeRecipeInput(input)

    if (authError) {
      return authError
    }

    if (!normalizedInput) {
      return {
        ok: false,
        error: "กรุณากรอกชื่อเมนู และเพิ่มวัตถุดิบอย่างน้อย 1 รายการ",
      }
    }

    try {
      await createRecipeMutation.mutateAsync({
        branchId: activeBranchId,
        input: normalizedInput,
      })
      await refreshRecipeAndInventory(activeBranchId)

      return { ok: true }
    } catch (error) {
      const message = errorMessage(error, "ไม่สามารถสร้างสูตรอาหารได้")
      setRecipeMutationError(message)
      void refreshRecipeAndInventory(activeBranchId)

      return { ok: false, error: message }
    }
  }

  async function updateRecipe(
    recipeId: string,
    input: RecipeFormInput
  ): Promise<ActionResult> {
    const authError = recipeAuthError()
    const normalizedInput = normalizeRecipeInput(input)

    if (authError) {
      return authError
    }

    if (!normalizedInput) {
      return {
        ok: false,
        error: "กรุณากรอกชื่อเมนู และเพิ่มวัตถุดิบอย่างน้อย 1 รายการ",
      }
    }

    try {
      await updateRecipeMutation.mutateAsync({
        branchId: activeBranchId,
        recipeId,
        input: normalizedInput,
      })
      await refreshRecipeAndInventory(activeBranchId)

      return { ok: true }
    } catch (error) {
      const message = errorMessage(error, "ไม่สามารถแก้ไขสูตรอาหารได้")
      setRecipeMutationError(message)

      return { ok: false, error: message }
    }
  }

  async function deleteRecipe(recipeId: string): Promise<ActionResult> {
    const authError = recipeAuthError()

    if (authError) {
      return authError
    }

    try {
      await deleteRecipeMutation.mutateAsync({
        branchId: activeBranchId,
        recipeId,
      })
      await refreshRecipeAndInventory(activeBranchId)

      return { ok: true }
    } catch (error) {
      const message = errorMessage(error, "ไม่สามารถลบสูตรอาหารได้")
      setRecipeMutationError(message)

      return { ok: false, error: message }
    }
  }

  async function pinRecipe(recipeId: string): Promise<ActionResult> {
    const authError = recipeAuthError()

    if (authError) {
      return authError
    }

    if (!recipeList.some((recipe) => recipe.id === recipeId)) {
      return {
        ok: false,
        error: "ไม่พบสูตรอาหารที่ต้องการปักหมุด",
      }
    }

    try {
      await pinRecipeMutation.mutateAsync({
        branchId: activeBranchId,
        recipeId,
      })
      await refreshRecipeAndInventory(activeBranchId)

      return { ok: true }
    } catch (error) {
      const message = errorMessage(error, "ไม่สามารถปักหมุดสูตรอาหารได้")
      setRecipeMutationError(message)

      return { ok: false, error: message }
    }
  }

  async function unpinRecipe(recipeId: string): Promise<ActionResult> {
    const authError = recipeAuthError()

    if (authError) {
      return authError
    }

    try {
      await unpinRecipeMutation.mutateAsync({
        branchId: activeBranchId,
        recipeId,
      })
      await refreshRecipeAndInventory(activeBranchId)

      return { ok: true }
    } catch (error) {
      const message = errorMessage(error, "ไม่สามารถถอนปักหมุดสูตรอาหารได้")
      setRecipeMutationError(message)

      return { ok: false, error: message }
    }
  }

  async function cookRecipe(recipeId: string): Promise<ActionResult> {
    const authError = recipeAuthError()
    const recipeImpact = recipeImpacts.find((item) => item.id === recipeId)
    const plan = recipePlanByRecipeId[recipeId]

    if (authError) {
      return authError
    }

    if (!recipeImpact?.isPinned || recipeImpact.isCooked || !recipeImpact.canProduce) {
      return {
        ok: false,
        error: "ยังปรุงไม่ได้ กรุณาตรวจสอบวัตถุดิบคงเหลือก่อน",
      }
    }

    if (!plan || plan.status !== "pinned") {
      return {
        ok: false,
        error: "ไม่พบแผนสูตรอาหารที่ปักหมุด",
      }
    }

    try {
      await cookRecipeMutation.mutateAsync({
        branchId: activeBranchId,
        planId: plan.id,
      })
      await refreshRecipeAndInventory(activeBranchId)

      return { ok: true }
    } catch (error) {
      const message = errorMessage(error, "ไม่สามารถปรุงรายการอาหารได้")
      setRecipeMutationError(message)

      return { ok: false, error: message }
    }
  }

  function sanitizeBranchIds(branchIds: string[], role?: MemberRole) {
    const allowedBranchIds =
      currentMember?.role === "owner"
        ? branches.map((branch) => branch.id)
        : accessibleBranchIds
    const allowed = new Set(allowedBranchIds)
    const sanitized = branchIds.filter((branchId) => allowed.has(branchId))
    const roleScoped =
      role === "staff" ? sanitized.slice(0, 1) : sanitized

    return roleScoped.length > 0
      ? roleScoped
      : activeBranchId
        ? [activeBranchId]
        : allowedBranchIds.slice(0, 1)
  }

  async function addMember(input: MemberFormInput): Promise<boolean> {
    const trimmedUsername = input.username.trim().toLowerCase()
    const branchIds = sanitizeBranchIds(input.branchIds, input.role)

    if (
      !input.name.trim() ||
      !trimmedUsername ||
      input.password.trim().length < 6 ||
      branchIds.length === 0
    ) {
      return false
    }

    try {
      await addMemberMutation.mutateAsync({
        name: input.name.trim(),
        username: trimmedUsername,
        password: input.password.trim(),
        role: input.role,
        branchIds,
      })
      return true
    } catch {
      return false
    }
  }

  function updateMemberRole(memberId: string, role: MemberRole) {
    setMembers((items) =>
      items.map((member) =>
        member.id === memberId
          ? {
              ...member,
              role,
              permissions: canManageMenuPermissions
                ? normalizeMemberPermissions(role)
                : member.permissions,
            }
          : member
      )
    )
    setCurrentMember((member) =>
      member?.id === memberId
        ? {
            ...member,
            role,
            permissions: canManageMenuPermissions
              ? normalizeMemberPermissions(role)
              : member.permissions,
          }
        : member
    )
    updateMemberMutation.mutate({ memberId, input: { role } })
  }

  function updateMemberStatus(memberId: string, status: MemberStatus) {
    setMembers((items) =>
      items.map((member) =>
        member.id === memberId ? { ...member, status } : member
      )
    )
    setCurrentMember((member) =>
      member?.id === memberId && status !== "active" ? null : member
    )
    if (currentMember?.id === memberId && status !== "active") {
      clearMemberSession()
      clearBranchSession()
    }
    updateMemberMutation.mutate({ memberId, input: { status } })
  }

  function updateMemberBranches(memberId: string, branchIds: string[]) {
    const targetMember = members.find((member) => member.id === memberId)
    const nextBranchIds = sanitizeBranchIds(branchIds, targetMember?.role)

    setMembers((items) =>
      items.map((member) =>
        member.id === memberId
          ? {
              ...member,
              branchIds: nextBranchIds,
              primaryBranchId: nextBranchIds[0],
            }
          : member
      )
    )
    setCurrentMember((member) =>
      member?.id === memberId
        ? {
            ...member,
            branchIds: nextBranchIds,
            primaryBranchId: nextBranchIds[0],
          }
        : member
    )
    updateMemberMutation.mutate({ memberId, input: { branchIds: nextBranchIds } })
  }

  async function updateMemberProfile(
    memberId: string,
    input: MemberProfileInput
  ): Promise<boolean> {
    const nextName = input.name.trim()
    const nextUsername = input.username.trim().toLowerCase()
    const nextPassword = input.password?.trim()

    if (
      !nextName ||
      !nextUsername ||
      (input.password !== undefined && (!nextPassword || nextPassword.length < 6))
    ) {
      return false
    }

    setMembers((items) =>
      items.map((member) =>
        member.id === memberId
          ? {
              ...member,
              name: nextName,
              username: nextUsername,
              permissions: input.permissions ?? member.permissions,
            }
          : member
      )
    )
    setCurrentMember((member) =>
      member?.id === memberId
        ? {
            ...member,
            name: nextName,
            username: nextUsername,
            permissions: input.permissions ?? member.permissions,
          }
        : member
    )

    try {
      await updateMemberMutation.mutateAsync({
        memberId,
        input: {
          name: nextName,
          username: nextUsername,
          ...(nextPassword ? { password: nextPassword } : {}),
          ...(input.permissions ? { permissions: input.permissions } : {}),
        },
      })
      return true
    } catch {
      return false
    }
  }


  return {
    activeView: effectiveActiveView,
    setActiveView,
    currentMember,
    isAuthReady,
    isLoginPending: loginMutation.isPending,
    login,
    logout,
    branches,
    managedBranches: (managedBranchesQuery.data ?? []) as ManagedBranch[],
    activeBranch,
    activeBranchId,
    accessibleBranches,
    setActiveBranch,
    dashboardSummary,
    isDashboardLoading,
    dashboardError,
    notifications:
      (notificationsQuery.data?.notifications ?? []) as SystemNotification[],
    notificationRecentCount: notificationsQuery.data?.recentCount ?? 0,
    notificationHasMore: notificationsQuery.data?.pageInfo.hasMore ?? false,
    isNotificationsLoading: notificationsQuery.isPending,
    notificationError: notificationsQuery.isError
      ? errorMessage(
          notificationsQuery.error,
          "ไม่สามารถโหลดการแจ้งเตือนได้"
        )
      : "",
    refreshNotifications: () => notificationsQuery.refetch(),
    purchaseDate,
    setPurchaseDate,
    purchaseItems,
    purchaseDateKey,
    usageDate,
    usageDateKey,
    usageItems,
    isUsageFormDraftSaved:
      usageItems.length > 0 &&
      activeWorkspace.usageFormDraftSavedSignature ===
        usageFormDraftSignature(activeWorkspace),
    usageMovements,
    refreshUsageMovements: async () => {
      const result = await usageMovementsQuery.refetch({ throwOnError: true })
      if (!result.data) throw new Error("ไม่สามารถโหลดรายการของใช้ไปล่าสุดได้")
      return result.data
    },
    usageReasons,
    setUsageDate,
    saveFormDraft,
    updateUsageItem,
    addUsageItem,
    addUsageBatch,
    addUsageItemToBatch,
    renameUsageBatch,
    updateUsageBatchReason,
    removeUsageBatch,
    removeUsageItem,
    importUsageText,
    clearUsageTextImportError,
    scanUsageImage,
    clearUsageScanError,
    submitUsageDraft,
    draftPurchasesForDate: draftPurchaseHistory,
    editingPurchaseDraftId,
    savedPurchasesForDate: savedPurchaseHistory,
    savedPurchaseTotalForDate,
    purchaseBudgetStatus,
    canEditPurchase,
    canDeletePurchaseRecords,
    canDeleteUsageRecords,
    updatePurchaseItem,
    addPurchaseItem,
    addPurchaseBill,
    addPurchaseItemToBill,
    renamePurchaseBill,
    removePurchaseBill,
    addSuggestedPurchaseItems,
    removePurchaseItem,
    importPurchaseText,
    clearPurchaseTextImportError,
    scanPurchaseImage,
    clearPurchaseScanError,
    beginPurchaseDraftEdit,
    cancelPurchaseDraftEdit,
    savePurchaseDraft,
    deletePurchaseDraft,
    deletePurchaseDraftItem,
    deleteSavedPurchase,
    deleteSavedUsageBatch,
    submitPurchase,
    isPurchasesLoading,
    isUsageMovementsLoading,
    isUsageReasonsLoading: usageReasonsQuery.isPending && shouldLoadUsageReasons,
    isPurchaseSaving:
      createPurchaseMutation.isPending ||
      updatePurchaseDraftMutation.isPending ||
      uploadPurchaseReceiptMutation.isPending,
    isPurchaseScanning: scanPurchaseMutation.isPending,
    isPurchaseTextImporting: importPurchaseTextMutation.isPending,
    isUsageSaving:
      createUsageMutation.isPending || uploadUsageReceiptMutation.isPending,
    isUsageScanning: scanUsageMutation.isPending,
    isUsageTextImporting: importUsageTextMutation.isPending,
    isPurchaseDraftDeleting:
      deletePurchaseDraftMutation.isPending ||
      deletePurchaseDraftItemMutation.isPending,
    isDailyRecordDeleting:
      deleteSavedPurchaseMutation.isPending ||
      deleteUsageBatchMutation.isPending,
    purchaseError,
    purchaseScanError,
    purchaseTextImportError,
    usageScanError,
    usageTextImportError,
    usageError,
    canManageBranchBudget,
    canManageBranches,
    canManageIngredientCatalog,
    clearBranchStock,
    isManagedBranchesLoading: managedBranchesQuery.isPending && shouldLoadManagedBranches,
    isBranchSaving:
      createBranchMutation.isPending ||
      updateBranchMutation.isPending ||
      deactivateBranchMutation.isPending ||
      restoreBranchMutation.isPending,
    branchError:
      branchMutationError ||
      (managedBranchesQuery.isError
        ? errorMessage(managedBranchesQuery.error, "ไม่สามารถโหลดรายการสาขาได้")
        : ""),
    createBranch,
    updateBranchDetails,
    deactivateBranch,
    restoreBranch,
    isBranchBudgetSaving: updateBranchBudgetMutation.isPending,
    updateBranchBudget,
    ingredients: ingredientList,
    ingredientById,
    inventoryItems: inventoryList,
    inventoryRows,
    isInventoryLoading,
    isInventorySaving: updateInventoryMutation.isPending,
    isInventoryDeleting: deleteInventoryMutation.isPending,
    isIngredientSaving: createIngredientMutation.isPending,
    isStockOutSaving: createStockOutMutation.isPending,
    inventoryError,
    canEditInventory,
    submitStockCheck,
    refreshStockCheckInventory,
    canEditRecipes,
    canEditUsage,
    addIngredientFromPurchase,
    updateInventoryItem,
    deleteInventoryItem,
    recordStockOut,
    lowStockItems,
    purchaseOrderRows,
    purchaseOrderSource,
    purchaseOrderDraftItems,
    purchaseOrderDraftSavedAt,
    currentPurchaseTotal,
    purchaseSeries: reportPurchaseSeries,
    cashFlowMetrics: activeCashFlowMetrics,
    reportPurchaseSeries,
    reportBranchPurchaseSeries,
    reportBranchStockOutSeries,
    reportUsageReasonTotals: reportSummary.usageReasonTotals,
    reportDailyUsageReasonTotals: reportSummary.dailyUsageReasonTotals,
    reportDateRange: {
      from: new Date(`${reportDateRangeKeys.from}T12:00:00`),
      to: new Date(`${reportDateRangeKeys.to}T12:00:00`),
    },
    setReportDateRange,
    dailyBudgetUsageByBranch,
    reportCashFlowMetrics,
    reportBranchSummary,
    isReportsLoading,
    reportsError,
    recipeImpacts,
    pinnedRecipeImpacts,
    recipeStats,
    isRecipesLoading,
    isRecipeSaving,
    recipeError,
    addRecipe,
    updateRecipe,
    deleteRecipe,
    pinRecipe,
    unpinRecipe,
    cookRecipe,
    members,
    memberStats,
    canManageMembers,
    canManageMenuPermissions,
    memberError,
    isMembersLoading: membersQuery.isPending && shouldLoadMembers,
    isMemberSaving: addMemberMutation.isPending || updateMemberMutation.isPending,
    addMember,
    updateMemberRole,
    updateMemberStatus,
    updateMemberBranches,
    updateMemberProfile,
  }
}

export type EasyReceiptStore = ReturnType<typeof useEasyReceiptStore>
