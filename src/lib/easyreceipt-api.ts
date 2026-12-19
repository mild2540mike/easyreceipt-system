import type { SavedStockCheck, StockCheckSaveInput, StockCheckSummary } from "@/lib/stock-check"
import type {
  Branch,
  Ingredient,
  InventoryItem,
  ManagedBranch,
  Member,
  MemberMenuPermissions,
  MemberRole,
  MemberStatus,
  PurchaseReceiptImage,
  StoredPurchaseReceiptImage,
  Recipe,
  RecipeIngredient,
} from "@/lib/easyreceipt-data"

const apiBaseUrl = process.env.NEXT_PUBLIC_EASYRECEIPT_API_URL

export class StockCheckApiError extends Error {
  constructor(message: string, public status: number, public ingredientIds: string[] = []) {
    super(message)
    this.name = "StockCheckApiError"
  }
}

async function stockCheckRequest<T>(branchId: string, suffix = "", input?: StockCheckSaveInput): Promise<T> {
  if (!apiBaseUrl) throw new Error("ยังไม่ได้เชื่อมต่อระบบบันทึกข้อมูล")
  const response = await fetch(`${apiBaseUrl}/branches/${encodeURIComponent(branchId)}/stock-checks${suffix}`, {
    credentials: "include",
    signal: AbortSignal.timeout(40_000),
    ...(input ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(input) } : {}),
  })
  if (!response.ok) {
    const data = await response.json().catch(() => null)
    throw new StockCheckApiError(data?.error?.message ?? "บันทึกหรือโหลดผลเช็คไม่สำเร็จ กรุณาลองอีกครั้ง", response.status,
      Array.isArray(data?.error?.details?.ingredientIds) ? data.error.details.ingredientIds : [])
  }
  return response.json() as Promise<T>
}

export async function apiSaveStockCheck(branchId: string, input: StockCheckSaveInput) {
  return (await stockCheckRequest<{ check: SavedStockCheck }>(branchId, "", input)).check
}

export function apiGetStockChecks(branchId: string, offset = 0) {
  return stockCheckRequest<{ checks: StockCheckSummary[]; nextOffset: number | null }>(branchId, `?offset=${offset}`)
}

export async function apiGetStockCheck(branchId: string, checkId: string) {
  return (await stockCheckRequest<{ check: SavedStockCheck }>(branchId, `/${encodeURIComponent(checkId)}`)).check
}

function apiAssetUrl(path: string) {
  if (!apiBaseUrl) {
    return path
  }

  try {
    return new URL(path, apiBaseUrl).toString()
  } catch {
    return path
  }
}

type ApiMember = {
  id: string
  organizationId: string
  primaryBranchId: string | null
  name: string
  username: string
  role: string
  status: string
  permissions?: MemberMenuPermissions
  lastActiveAt: string | null
  joinedAt: string
}

type ApiBranch = Omit<Branch, "dailyPurchaseBudget"> & {
  dailyPurchaseBudget?: number | string | null
}

type ApiManagedBranch = ApiBranch & {
  assignedMemberCount: number
  soleAccessMemberCount: number
}

export type CreateBranchApiInput = {
  code: string
  name: string
  location: string
}

export type UpdateBranchApiInput = {
  name: string
  location: string
}

type ApiMemberWithBranches = ApiMember & {
  branches: ApiBranch[]
}

export type AddMemberApiInput = {
  name: string
  username: string
  password: string
  role: string
  branchIds: string[]
  permissions?: MemberMenuPermissions
}

export type UpdateMemberApiInput = {
  name?: string
  username?: string
  password?: string
  role?: string
  status?: string
  branchIds?: string[]
  permissions?: MemberMenuPermissions
}

type ApiAuthResponse = {
  member: ApiMember
  branchIds?: string[]
  branches?: ApiBranch[]
}

export type AuthSession = {
  member: Member
  branches: Branch[]
}

export type LoginInput = {
  username: string
  password: string
}

export type DashboardStockNeed = {
  ingredientId: string
  name: string
  unit: string
  onHand: number
  reservedQuantity: number
  suggestedPurchaseQuantity: number
}

export type DashboardSummary = {
  purchaseTotal: number
  cookingCount: number
  stockNeedCount: number
  stockNeeds: DashboardStockNeed[]
}

export type ReportSummary = {
  branchCount: number
  branchNames: string[]
  purchaseTotal: number
  stockOutTotal: number
  cookingCount: number
  stockMovementCount: number
  dailyPurchases: ReportDailyPurchase[]
  dailyStockOuts: ReportDailyStockOut[]
  usageReasonTotals: ReportUsageReasonTotal[]
  dailyUsageReasonTotals: ReportDailyUsageReasonTotal[]
}

export type ReportDailyPurchase = {
  date: string
  branchId: string
  branchName: string
  total: number
}

export type ReportDailyStockOut = {
  date: string
  branchId: string
  branchName: string
  total: number
}

export type ReportUsageReasonTotal = {
  reason: string
  total: number
  groupCount: number
}

export type ReportDailyUsageReasonTotal = ReportUsageReasonTotal & {
  date: string
  branchId: string
  branchName: string
}

export type PurchaseApiInput = {
  purchaseDate: string
  vendor?: string
  status?: "draft" | "saved"
  receiptImage?: StoredPurchaseReceiptImage
  draftPurchaseIds?: string[]
  items: {
    ingredientId: string
    quantity: number
    unit?: string
    unitPrice: number
  }[]
}

export type PurchaseBatchApiInput = {
  purchaseDate: string
  status?: "draft" | "saved"
  bills: {
    name: string
    receiptImage?: StoredPurchaseReceiptImage
    draftPurchaseIds?: string[]
    items: PurchaseApiInput["items"]
  }[]
}

export type PurchaseDraftUpdateInput = {
  purchaseDate: string
  name: string
  items: PurchaseApiInput["items"]
}

export type PurchaseScanImageInput = PurchaseReceiptImage

export type PurchaseScanResult = {
  billName: string
  receiptDate: string | null
  sourceType: "printed" | "handwritten" | "mixed" | "unknown"
  items: {
    rawName: string
    ingredientId: string | null
    quantity: number
    unit: string
    unitPrice: number
    lineTotal: number
    warnings: string[]
  }[]
  warnings: string[]
}

export type PurchaseTextImportMode = "ai" | "inventory"

export type PurchaseTextImportResult = {
  mode: PurchaseTextImportMode
  items: {
    rawName: string
    ingredientId: string | null
    quantity: number
    unit: string
    unitPrice: number
    lineTotal: number
    warnings: string[]
    suggestions: {
      ingredientId: string
      name: string
      unit: string
      defaultPrice: number
      matchKind: "exact" | "contains" | "approximate"
      score: number
    }[]
  }[]
  warnings: string[]
}

export type UsageTextImportMode = PurchaseTextImportMode

export type UsageTextImportResult = {
  mode: UsageTextImportMode
  items: {
    rawName: string
    ingredientId: string | null
    quantity: number
    unit: string
    warnings: string[]
    suggestions: {
      ingredientId: string
      name: string
      unit: string
      matchKind: "exact" | "contains" | "approximate"
      score: number
    }[]
  }[]
  warnings: string[]
}

type ApiPurchaseItem = {
  id: string
  ingredientId: string
  ingredient?: ApiIngredient
  quantity: number | string
  unit: string
  unitPrice: number | string
  lineTotal: number | string
}

type ApiPurchase = {
  id: string
  purchaseDate: string
  vendor: string
  status?: string
  totalAmount: number | string
  receiptImageStoredName?: string | null
  items: ApiPurchaseItem[]
}

export type NormalizedPurchase = {
  id: string
  date: string
  purchasedAt: string
  vendor: string
  status: "draft" | "saved" | "posted"
  total: number
  receiptImagePath: string | null
  items: {
    id: string
    ingredientId: string
    ingredient?: Ingredient
    quantity: number
    unit: string
    unitPrice: number
    lineTotal: number
  }[]
}

type ApiIngredient = {
  id: string
  name: string
  category: string
  unit: string
  defaultPrice: number | string
  supplier: string
  lastPriceUpdatedAt?: string | null
  lastPriceUpdatedBy?: { id: string; name: string } | null
  lastPriceUpdatedBranch?: { id: string; code: string; name: string } | null
  lastPriceSource?: Ingredient["lastPriceSource"]
}

export type ApiInventoryRow = {
  id: string
  branchId: string
  ingredientId: string
  ingredient: ApiIngredient
  onHand: number | string
  reservedQuantity: number | string
  reorderPoint: number | string
  costPerUnit: number | string
  available?: number | string
  suggestedPurchaseQuantity?: number | string
  lastUpdatedAt: string
  inventoryVersion?: string
  lastCount?: InventoryItem["lastCount"]
}

export type ApiInventoryResponse = {
  inventory: ApiInventoryRow[]
}

type ApiStockMovement = {
  id: string
  branchId: string
  ingredientId: string
  ingredient?: ApiIngredient
  createdBy?: {
    id: string
    name: string
    username: string
  } | null
  movementType: string
  quantity: number | string
  unit: string
  unitCost: number | string
  beforeQuantity: number | string
  afterQuantity: number | string
  reason?: string
  batchId?: string
  batchName?: string
  receiptImagePath?: string | null
  occurredAt: string
}

type ApiUsageReason = {
  id: string
  label: string
}

export type UpdateInventoryApiInput = {
  catalog?: {
    name?: string
    category?: string
    unit?: string
    defaultPrice?: number
    supplier?: string
  }
  inventory?: {
    onHand?: number
    reorderPoint?: number
    costPerUnit?: number
  }
}

export type CreateIngredientFromPurchaseApiInput = {
  name: string
  unit: string
  unitPrice: number
  supplier?: string
}

export type StockOutApiInput = {
  ingredientId: string
  movementType: "waste_out" | "sale_out" | "usage_out"
  quantity: number
  reason: string
  photo: {
    name: string
    type: string
    size: number
    dataUrl: string
  }
}

export type UsageApiInput = {
  occurredAt?: string
  reason: string
  items: {
    ingredientId: string
    quantity: number
  }[]
}

export type UsageBatchApiInput = {
  occurredAt?: string
  groups: {
    batchId: string
    name: string
    reason: string
    receiptImage?: StoredPurchaseReceiptImage
    items: UsageApiInput["items"]
  }[]
}

export type UpdateBranchBudgetApiInput = {
  dailyPurchaseBudget: number | null
}

export type NormalizedInventorySnapshot = {
  ingredients: Ingredient[]
  inventoryItems: InventoryItem[]
}

export type NormalizedInventoryRow = {
  ingredient: Ingredient
  inventoryItem: InventoryItem
}

export type NormalizedStockMovement = {
  id: string
  branchId: string
  ingredientId: string
  ingredient?: Ingredient
  createdByName: string
  movementType: string
  quantity: number
  unit: string
  unitCost: number
  beforeQuantity: number
  afterQuantity: number
  reason: string
  batchId: string
  batchName: string
  receiptImagePath: string | null
  occurredAt: string
}

export type NotificationType =
  | "purchase_received"
  | "usage_out"
  | "inventory_updated"
  | "inventory_deleted"
  | "auth_login"
  | "auth_logout"

export type NotificationItemDetail = {
  ingredientId?: string
  ingredientName?: string
  quantity?: number
  unit?: string
}

export type NotificationChange = {
  field: string
  before: string | number | null
  after: string | number | null
}

export type SystemNotification = {
  id: string
  type: NotificationType
  actor: {
    id: string
    name: string
    username: string
  } | null
  branch: {
    id: string
    name: string
    code: string
  } | null
  occurredAt: string
  title: string
  summary: string
  metadata: {
    name?: string
    reason?: string
    itemCount?: number
    totalAmount?: number
    ingredientId?: string
    ingredientName?: string
    items?: NotificationItemDetail[]
    changes?: NotificationChange[]
  }
}

export type NotificationFeed = {
  notifications: SystemNotification[]
  recentCount: number
  pageInfo: {
    limit: number
    hasMore: boolean
  }
}

export type ApiRecipeItem = {
  id: string
  ingredientId: string
  ingredient?: ApiIngredient
  quantity: number | string
}

export type ApiRecipePlan = {
  id: string
  status: string
  batchCount: number
  plannedAt: string
  cookedAt: string | null
  reservations?: {
    id: string
    ingredientId: string
    quantity: number | string
    status: string
  }[]
}

export type ApiRecipe = {
  id: string
  branchId: string
  name: string
  menuCategory: string
  yield: number | string
  pricePerServing: number | string
  isActive: boolean
  items: ApiRecipeItem[]
  pinnedPlans?: ApiRecipePlan[]
}

export type RecipeApiInput = {
  name: string
  menuCategory: string
  yield: number
  pricePerServing: number
  ingredients: RecipeIngredient[]
}

export type NormalizedRecipePlan = {
  id: string
  status: string
}

export type NormalizedRecipeSnapshot = {
  recipes: Recipe[]
  pinnedRecipeIds: string[]
  cookedRecipeIds: string[]
  recipePlanByRecipeId: Record<string, NormalizedRecipePlan>
}

function isMemberRole(role: string): role is MemberRole {
  return (
    role === "owner" ||
    role === "manager" ||
    role === "staff"
  )
}

function isMemberStatus(status: string): status is MemberStatus {
  return status === "active" || status === "suspended"
}

function formatLastActive(value: string | null) {
  if (!value) {
    return "-"
  }

  return new Intl.DateTimeFormat("th-TH", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value))
}

function normalizeMember(member: ApiMember, branchIds: string[]): Member {
  return {
    id: member.id,
    name: member.name,
    username: member.username,
    role: isMemberRole(member.role) ? member.role : "staff",
    status: isMemberStatus(member.status) ? member.status : "suspended",
    lastActive: formatLastActive(member.lastActiveAt),
    joinedAt: member.joinedAt.slice(0, 10),
    password: "",
    branchIds,
    primaryBranchId: member.primaryBranchId ?? branchIds[0] ?? "",
    permissions: member.permissions ?? {},
  }
}

function normalizeBranch(branch: ApiBranch): Branch {
  return {
    id: branch.id,
    code: branch.code,
    name: branch.name,
    location: branch.location,
    dailyPurchaseBudget:
      branch.dailyPurchaseBudget === null ||
      branch.dailyPurchaseBudget === undefined
        ? null
        : toNumber(branch.dailyPurchaseBudget),
    isActive: branch.isActive ?? true,
  }
}

function normalizeManagedBranch(branch: ApiManagedBranch): ManagedBranch {
  return {
    ...normalizeBranch(branch),
    assignedMemberCount: toNumber(branch.assignedMemberCount),
    soleAccessMemberCount: toNumber(branch.soleAccessMemberCount),
  }
}

async function parseJsonResponse<T>(response: Response) {
  const data = (await response.json().catch(() => null)) as
    | (T & { error?: { message?: string } })
    | null

  if (!response.ok) {
    throw new Error(data?.error?.message ?? "timetoeat API request failed.")
  }

  if (!data) {
    throw new Error("timetoeat API returned an empty response.")
  }

  return data as T
}

function authBranchIds(data: ApiAuthResponse) {
  return data.branchIds ?? data.branches?.map((branch) => branch.id) ?? []
}

function normalizeAuthSession(data: ApiAuthResponse): AuthSession {
  return {
    member: normalizeMember(data.member, authBranchIds(data)),
    branches: (data.branches ?? []).map(normalizeBranch),
  }
}

function toNumber(value: number | string | null | undefined) {
  const parsed = Number(value ?? 0)

  return Number.isFinite(parsed) ? parsed : 0
}

function formatApiDate(value: string | null | undefined) {
  if (!value) {
    return "-"
  }

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    return value.slice(0, 10)
  }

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

function formatApiDateTime(value: string | null | undefined) {
  if (!value) {
    return "-"
  }

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    return value
  }

  const timeParts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Bangkok",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date)
  const hour = timeParts.find((part) => part.type === "hour")?.value ?? "00"
  const minute =
    timeParts.find((part) => part.type === "minute")?.value ?? "00"

  return `${formatApiDate(value)} ${hour}:${minute} น.`
}

function normalizeIngredient(ingredient: ApiIngredient): Ingredient {
  return {
    id: ingredient.id,
    name: ingredient.name,
    category: ingredient.category,
    unit: ingredient.unit,
    defaultPrice: toNumber(ingredient.defaultPrice),
    supplier: ingredient.supplier,
    lastPriceUpdatedAt: ingredient.lastPriceUpdatedAt ?? null,
    lastPriceUpdatedBy: ingredient.lastPriceUpdatedBy ?? null,
    lastPriceUpdatedBranch: ingredient.lastPriceUpdatedBranch ?? null,
    lastPriceSource: ingredient.lastPriceSource ?? null,
  }
}

function normalizeInventoryRow(row: ApiInventoryRow): NormalizedInventoryRow {
  return {
    ingredient: normalizeIngredient(row.ingredient),
    inventoryItem: {
      ingredientId: row.ingredientId,
      onHand: toNumber(row.onHand),
      reserved: toNumber(row.reservedQuantity),
      reorderPoint: toNumber(row.reorderPoint),
      costPerUnit: toNumber(row.costPerUnit),
      lastUpdated: formatApiDateTime(row.lastUpdatedAt),
      inventoryVersion: row.inventoryVersion,
      lastCount: row.lastCount,
    },
  }
}

function normalizeStockMovement(row: ApiStockMovement): NormalizedStockMovement {
  return {
    id: row.id,
    branchId: row.branchId,
    ingredientId: row.ingredientId,
    ingredient: row.ingredient ? normalizeIngredient(row.ingredient) : undefined,
    createdByName: row.createdBy?.name ?? row.createdBy?.username ?? "-",
    movementType: row.movementType,
    quantity: toNumber(row.quantity),
    unit: row.unit,
    unitCost: toNumber(row.unitCost),
    beforeQuantity: toNumber(row.beforeQuantity),
    afterQuantity: toNumber(row.afterQuantity),
    reason: row.reason ?? "",
    batchId: row.batchId ?? "",
    batchName: row.batchName ?? "",
    receiptImagePath: row.receiptImagePath
      ? apiAssetUrl(row.receiptImagePath)
      : null,
    occurredAt: row.occurredAt,
  }
}

function normalizePurchase(purchase: ApiPurchase): NormalizedPurchase {
  const status =
    purchase.status === "draft" || purchase.status === "posted"
      ? purchase.status
      : "saved"

  return {
    id: purchase.id,
    date: formatApiDate(purchase.purchaseDate),
    purchasedAt: purchase.purchaseDate,
    vendor: purchase.vendor,
    status,
    total: toNumber(purchase.totalAmount),
    receiptImagePath: purchase.receiptImageStoredName
      ? apiAssetUrl(
          `/uploads/purchase/${encodeURIComponent(
            purchase.receiptImageStoredName
          )}`
        )
      : null,
    items: purchase.items.map((item) => ({
      id: item.id,
      ingredientId: item.ingredientId,
      ingredient: item.ingredient ? normalizeIngredient(item.ingredient) : undefined,
      quantity: toNumber(item.quantity),
      unit: item.unit,
      unitPrice: toNumber(item.unitPrice),
      lineTotal: toNumber(item.lineTotal),
    })),
  }
}

function normalizeRecipe(recipe: ApiRecipe): Recipe {
  return {
    id: recipe.id,
    name: recipe.name,
    menuCategory: recipe.menuCategory,
    yield: Math.max(Math.round(toNumber(recipe.yield)), 1),
    pricePerServing: toNumber(recipe.pricePerServing),
    ingredients: recipe.items.map((item) => ({
      ingredientId: item.ingredientId,
      quantity: toNumber(item.quantity),
    })),
  }
}

function latestRecipePlan(recipe: ApiRecipe) {
  const plans = [...(recipe.pinnedPlans ?? [])].sort(
    (left, right) =>
      new Date(right.plannedAt).getTime() - new Date(left.plannedAt).getTime()
  )

  return (
    plans.find((plan) => plan.status === "pinned") ??
    plans.find((plan) => plan.status === "cooked") ??
    null
  )
}

function normalizeRecipeSnapshot(recipes: ApiRecipe[]): NormalizedRecipeSnapshot {
  const pinnedRecipeIds: string[] = []
  const cookedRecipeIds: string[] = []
  const recipePlanByRecipeId: Record<string, NormalizedRecipePlan> = {}

  for (const recipe of recipes) {
    const plan = latestRecipePlan(recipe)

    if (!plan) {
      continue
    }

    if (plan.status === "pinned" || plan.status === "cooked") {
      pinnedRecipeIds.push(recipe.id)
      recipePlanByRecipeId[recipe.id] = {
        id: plan.id,
        status: plan.status,
      }
    }

    if (plan.status === "cooked") {
      cookedRecipeIds.push(recipe.id)
    }
  }

  return {
    recipes: recipes.map(normalizeRecipe),
    pinnedRecipeIds,
    cookedRecipeIds,
    recipePlanByRecipeId,
  }
}

async function ensureEmptyResponse(response: Response) {
  if (response.ok) {
    return
  }

  const data = (await response.json().catch(() => null)) as
    | { error?: { message?: string } }
    | null

  throw new Error(data?.error?.message ?? "timetoeat API request failed.")
}

export async function apiLogin(input: LoginInput) {
  const response = await fetch(`${apiBaseUrl}/auth/login`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    credentials: "include",
    body: JSON.stringify(input),
  })
  const data = await parseJsonResponse<ApiAuthResponse>(response)

  return normalizeAuthSession(data)
}

export async function apiGetBranches(): Promise<Branch[]> {
  const response = await fetch(`${apiBaseUrl}/branches`, {
    method: "GET",
    credentials: "include",
  })
  const data = await parseJsonResponse<{ branches: ApiBranch[] }>(response)

  return data.branches.map(normalizeBranch)
}

export async function apiGetManagedBranches(): Promise<ManagedBranch[]> {
  const response = await fetch(`${apiBaseUrl}/branches/manage`, {
    method: "GET",
    credentials: "include",
  })
  const data = await parseJsonResponse<{ branches: ApiManagedBranch[] }>(response)

  return data.branches.map(normalizeManagedBranch)
}

export async function apiCreateBranch(
  input: CreateBranchApiInput
): Promise<Branch> {
  const response = await fetch(`${apiBaseUrl}/branches`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify(input),
  })
  const data = await parseJsonResponse<{ branch: ApiBranch }>(response)

  return normalizeBranch(data.branch)
}

export async function apiUpdateBranch(
  branchId: string,
  input: UpdateBranchApiInput
): Promise<Branch> {
  const response = await fetch(
    `${apiBaseUrl}/branches/${encodeURIComponent(branchId)}`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(input),
    }
  )
  const data = await parseJsonResponse<{ branch: ApiBranch }>(response)

  return normalizeBranch(data.branch)
}

export async function apiDeactivateBranch(branchId: string): Promise<void> {
  const response = await fetch(
    `${apiBaseUrl}/branches/${encodeURIComponent(branchId)}`,
    { method: "DELETE", credentials: "include" }
  )

  await ensureEmptyResponse(response)
}

export async function apiRestoreBranch(branchId: string): Promise<Branch> {
  const response = await fetch(
    `${apiBaseUrl}/branches/${encodeURIComponent(branchId)}/restore`,
    { method: "POST", credentials: "include" }
  )
  const data = await parseJsonResponse<{ branch: ApiBranch }>(response)

  return normalizeBranch(data.branch)
}

export async function apiUpdateBranchBudget(
  branchId: string,
  input: UpdateBranchBudgetApiInput
): Promise<Branch> {
  const response = await fetch(
    `${apiBaseUrl}/branches/${encodeURIComponent(branchId)}/budget`,
    {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
      },
      credentials: "include",
      body: JSON.stringify(input),
    }
  )
  const data = await parseJsonResponse<{ branch: ApiBranch }>(response)

  return normalizeBranch(data.branch)
}

export async function apiGetBranchDashboard(
  branchId: string
): Promise<DashboardSummary> {
  const response = await fetch(
    `${apiBaseUrl}/branches/${encodeURIComponent(branchId)}/dashboard`,
    {
      method: "GET",
      credentials: "include",
    }
  )
  const data = await parseJsonResponse<DashboardSummary>(response)

  return {
    purchaseTotal: toNumber(data.purchaseTotal),
    cookingCount: toNumber(data.cookingCount),
    stockNeedCount: toNumber(data.stockNeedCount),
    stockNeeds: data.stockNeeds.map((item) => ({
      ingredientId: item.ingredientId,
      name: item.name,
      unit: item.unit,
      onHand: toNumber(item.onHand),
      reservedQuantity: toNumber(item.reservedQuantity),
      suggestedPurchaseQuantity: toNumber(item.suggestedPurchaseQuantity),
    })),
  }
}

export async function apiGetBranchInventory(
  branchId: string
): Promise<NormalizedInventorySnapshot> {
  const response = await fetch(
    `${apiBaseUrl}/branches/${encodeURIComponent(branchId)}/inventory`,
    {
      method: "GET",
      credentials: "include",
    }
  )
  const data = await parseJsonResponse<ApiInventoryResponse>(response)
  const rows = data.inventory.map(normalizeInventoryRow)

  return {
    ingredients: rows.map((row) => row.ingredient),
    inventoryItems: rows.map((row) => row.inventoryItem),
  }
}

export async function apiUpdateBranchInventory(
  branchId: string,
  ingredientId: string,
  input: UpdateInventoryApiInput
): Promise<NormalizedInventoryRow> {
  const response = await fetch(
    `${apiBaseUrl}/branches/${encodeURIComponent(
      branchId
    )}/inventory/${encodeURIComponent(ingredientId)}`,
    {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
      },
      credentials: "include",
      body: JSON.stringify(input),
    }
  )
  const data = await parseJsonResponse<{ inventory: ApiInventoryRow }>(response)

  return normalizeInventoryRow(data.inventory)
}

export type StockClearPreview = {
  branchId: string
  name: string
  code: string
  count: number
  revision: string
}

export async function apiPreviewStockClear(branchId: string) {
  const response = await fetch(
    `${apiBaseUrl}/branches/${encodeURIComponent(branchId)}/inventory/clear-preview`,
    { credentials: "include", cache: "no-store" }
  )
  return parseJsonResponse<StockClearPreview>(response)
}

export async function apiClearStock(branchId: string, revision: string) {
  const response = await fetch(
    `${apiBaseUrl}/branches/${encodeURIComponent(branchId)}/inventory/clear`,
    {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ branchId, revision, confirmed: true }),
    }
  )
  return parseJsonResponse<{ count: number }>(response)
}

export async function apiDeleteBranchInventoryItem(
  branchId: string,
  ingredientId: string
): Promise<void> {
  const response = await fetch(
    `${apiBaseUrl}/branches/${encodeURIComponent(
      branchId
    )}/inventory/${encodeURIComponent(ingredientId)}`,
    {
      method: "DELETE",
      credentials: "include",
    }
  )

  await ensureEmptyResponse(response)
}

export async function apiCreateBranchIngredientFromPurchase(
  branchId: string,
  input: CreateIngredientFromPurchaseApiInput
): Promise<NormalizedInventoryRow> {
  const response = await fetch(
    `${apiBaseUrl}/branches/${encodeURIComponent(branchId)}/inventory/ingredients`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      credentials: "include",
      body: JSON.stringify(input),
    }
  )
  const data = await parseJsonResponse<{ inventory: ApiInventoryRow }>(response)

  return normalizeInventoryRow(data.inventory)
}

export async function apiCreateBranchStockOut(
  branchId: string,
  input: StockOutApiInput
): Promise<NormalizedInventoryRow> {
  const response = await fetch(
    `${apiBaseUrl}/branches/${encodeURIComponent(branchId)}/inventory/movements`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      credentials: "include",
      body: JSON.stringify(input),
    }
  )
  const data = await parseJsonResponse<{ inventory: ApiInventoryRow }>(response)

  return normalizeInventoryRow(data.inventory)
}

export async function apiGetBranchInventoryMovements(
  branchId: string,
  input: { date?: string; movementType?: string } = {}
): Promise<NormalizedStockMovement[]> {
  const params = new URLSearchParams()

  if (input.date) {
    params.set("date", input.date)
  }

  if (input.movementType) {
    params.set("movementType", input.movementType)
  }

  const query = params.toString()
  const response = await fetch(
    `${apiBaseUrl}/branches/${encodeURIComponent(branchId)}/inventory/movements${query ? `?${query}` : ""}`,
    {
      method: "GET",
      credentials: "include",
    }
  )
  const data = await parseJsonResponse<{ movements: ApiStockMovement[] }>(
    response
  )

  return data.movements.map(normalizeStockMovement)
}

export async function apiGetNotifications(
  branchId: string,
  input: { days?: number; limit?: number } = {}
): Promise<NotificationFeed> {
  const params = new URLSearchParams({ branchId })
  params.set("days", String(input.days ?? 7))
  params.set("limit", String(input.limit ?? 50))
  const response = await fetch(`${apiBaseUrl}/notifications?${params.toString()}`, {
    credentials: "include",
  })

  return parseJsonResponse<NotificationFeed>(response)
}

export async function apiGetBranchUsageReasons(
  branchId: string
): Promise<string[]> {
  const response = await fetch(
    `${apiBaseUrl}/branches/${encodeURIComponent(branchId)}/inventory/usage-reasons`,
    {
      method: "GET",
      credentials: "include",
    }
  )
  const data = await parseJsonResponse<{ reasons: ApiUsageReason[] }>(response)

  return data.reasons.map((reason) => reason.label.trim()).filter(Boolean)
}

export async function apiCreateBranchUsage(
  branchId: string,
  input: UsageApiInput
): Promise<{
  inventoryRows: NormalizedInventoryRow[]
  movements: NormalizedStockMovement[]
}> {
  const response = await fetch(
    `${apiBaseUrl}/branches/${encodeURIComponent(branchId)}/inventory/usage`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      credentials: "include",
      body: JSON.stringify(input),
    }
  )
  const data = await parseJsonResponse<{
    inventory: ApiInventoryRow[]
    movements: ApiStockMovement[]
  }>(response)

  return {
    inventoryRows: data.inventory.map(normalizeInventoryRow),
    movements: data.movements.map(normalizeStockMovement),
  }
}

export async function apiCreateBranchUsageBatch(
  branchId: string,
  input: UsageBatchApiInput
): Promise<{
  inventoryRows: NormalizedInventoryRow[]
  movements: NormalizedStockMovement[]
}> {
  const response = await fetch(
    `${apiBaseUrl}/branches/${encodeURIComponent(branchId)}/inventory/usage/batch`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      credentials: "include",
      body: JSON.stringify(input),
    }
  )
  const data = await parseJsonResponse<{
    inventory: ApiInventoryRow[]
    movements: ApiStockMovement[]
  }>(response)

  return {
    inventoryRows: data.inventory.map(normalizeInventoryRow),
    movements: data.movements.map(normalizeStockMovement),
  }
}

export async function apiScanBranchUsage(
  branchId: string,
  image: PurchaseScanImageInput
): Promise<PurchaseScanResult> {
  const response = await fetch(
    `${apiBaseUrl}/branches/${encodeURIComponent(branchId)}/inventory/usage/scan`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      credentials: "include",
      body: JSON.stringify({ image }),
    }
  )
  const data = await parseJsonResponse<{ scan: PurchaseScanResult }>(response)

  return data.scan
}

export async function apiUploadBranchUsageReceiptImage(
  branchId: string,
  image: PurchaseScanImageInput
): Promise<StoredPurchaseReceiptImage> {
  const response = await fetch(
    `${apiBaseUrl}/branches/${encodeURIComponent(branchId)}/inventory/usage/receipt-image`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      credentials: "include",
      body: JSON.stringify({ image }),
    }
  )
  const data = await parseJsonResponse<{
    receiptImage: StoredPurchaseReceiptImage & { path?: string }
  }>(response)

  return {
    originalName: data.receiptImage.originalName,
    storedName: data.receiptImage.storedName,
    type: data.receiptImage.type,
    size: data.receiptImage.size,
    url: data.receiptImage.url,
  }
}

export async function apiGetBranchPurchases(
  branchId: string,
  input: { date?: string } = {}
): Promise<NormalizedPurchase[]> {
  const params = new URLSearchParams()

  if (input.date) {
    params.set("date", input.date)
  }

  const query = params.toString()
  const response = await fetch(
    `${apiBaseUrl}/branches/${encodeURIComponent(branchId)}/purchases${query ? `?${query}` : ""}`,
    {
      method: "GET",
      credentials: "include",
    }
  )
  const data = await parseJsonResponse<{ purchases: ApiPurchase[] }>(response)

  return data.purchases.map(normalizePurchase)
}

export async function apiCreateBranchPurchase(
  branchId: string,
  input: PurchaseApiInput
): Promise<NormalizedPurchase> {
  const response = await fetch(
    `${apiBaseUrl}/branches/${encodeURIComponent(branchId)}/purchases`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      credentials: "include",
      body: JSON.stringify(input),
    }
  )
  const data = await parseJsonResponse<{ purchase: ApiPurchase }>(response)

  return normalizePurchase(data.purchase)
}

export async function apiCreateBranchPurchaseBatch(
  branchId: string,
  input: PurchaseBatchApiInput
): Promise<NormalizedPurchase[]> {
  const response = await fetch(
    `${apiBaseUrl}/branches/${encodeURIComponent(branchId)}/purchases/batch`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      credentials: "include",
      body: JSON.stringify(input),
    }
  )
  const data = await parseJsonResponse<{ purchases: ApiPurchase[] }>(response)

  return data.purchases.map(normalizePurchase)
}

export async function apiScanBranchPurchase(
  branchId: string,
  image: PurchaseScanImageInput
): Promise<PurchaseScanResult> {
  const response = await fetch(
    `${apiBaseUrl}/branches/${encodeURIComponent(branchId)}/purchases/scan`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      credentials: "include",
      body: JSON.stringify({ image }),
    }
  )
  const data = await parseJsonResponse<{ scan: PurchaseScanResult }>(response)

  return data.scan
}

export async function apiImportBranchUsageText(
  branchId: string,
  text: string,
  mode: UsageTextImportMode
): Promise<UsageTextImportResult> {
  const response = await fetch(
    `${apiBaseUrl}/branches/${encodeURIComponent(branchId)}/inventory/usage/text-import`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      credentials: "include",
      body: JSON.stringify({ text, mode }),
    }
  )
  const data = await parseJsonResponse<{ import: UsageTextImportResult }>(response)

  return data.import
}

export async function apiImportBranchPurchaseText(
  branchId: string,
  text: string,
  mode: PurchaseTextImportMode
): Promise<PurchaseTextImportResult> {
  const response = await fetch(
    `${apiBaseUrl}/branches/${encodeURIComponent(branchId)}/purchases/text-import`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      credentials: "include",
      body: JSON.stringify({ text, mode }),
    }
  )
  const data = await parseJsonResponse<{ import: PurchaseTextImportResult }>(response)

  return data.import
}

export async function apiUploadBranchPurchaseReceiptImage(
  branchId: string,
  image: PurchaseScanImageInput
): Promise<StoredPurchaseReceiptImage> {
  const response = await fetch(
    `${apiBaseUrl}/branches/${encodeURIComponent(branchId)}/purchases/receipt-image`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      credentials: "include",
      body: JSON.stringify({ image }),
    }
  )
  const data = await parseJsonResponse<{
    receiptImage: StoredPurchaseReceiptImage & { path?: string }
  }>(response)

  return {
    originalName: data.receiptImage.originalName,
    storedName: data.receiptImage.storedName,
    type: data.receiptImage.type,
    size: data.receiptImage.size,
    url: data.receiptImage.url,
  }
}

export async function apiDeleteBranchPurchaseDraft(
  branchId: string,
  purchaseId: string
): Promise<void> {
  const response = await fetch(
    `${apiBaseUrl}/branches/${encodeURIComponent(branchId)}/purchases/${encodeURIComponent(purchaseId)}`,
    {
      method: "DELETE",
      credentials: "include",
    }
  )

  await ensureEmptyResponse(response)
}

export async function apiUpdateBranchPurchaseDraft(
  branchId: string,
  purchaseId: string,
  input: PurchaseDraftUpdateInput
): Promise<NormalizedPurchase> {
  const response = await fetch(
    `${apiBaseUrl}/branches/${encodeURIComponent(branchId)}/purchases/${encodeURIComponent(purchaseId)}`,
    {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
      },
      credentials: "include",
      body: JSON.stringify(input),
    }
  )
  const data = await parseJsonResponse<{ purchase: ApiPurchase }>(response)

  return normalizePurchase(data.purchase)
}

export async function apiDeleteBranchPurchase(
  branchId: string,
  purchaseId: string
): Promise<void> {
  return apiDeleteBranchPurchaseDraft(branchId, purchaseId)
}

export async function apiDeleteBranchPurchaseDraftItem(
  branchId: string,
  purchaseId: string,
  itemId: string
): Promise<void> {
  const response = await fetch(
    `${apiBaseUrl}/branches/${encodeURIComponent(branchId)}/purchases/${encodeURIComponent(purchaseId)}/items/${encodeURIComponent(itemId)}`,
    {
      method: "DELETE",
      credentials: "include",
    }
  )

  await ensureEmptyResponse(response)
}

export async function apiDeleteBranchUsageBatch(
  branchId: string,
  movementIds: string[]
): Promise<void> {
  const response = await fetch(
    `${apiBaseUrl}/branches/${encodeURIComponent(branchId)}/inventory/usage/batches`,
    {
      method: "DELETE",
      headers: {
        "Content-Type": "application/json",
      },
      credentials: "include",
      body: JSON.stringify({ movementIds }),
    }
  )

  await ensureEmptyResponse(response)
}

export async function apiGetBranchRecipes(
  branchId: string
): Promise<NormalizedRecipeSnapshot> {
  const response = await fetch(
    `${apiBaseUrl}/branches/${encodeURIComponent(branchId)}/recipes`,
    {
      method: "GET",
      credentials: "include",
    }
  )
  const data = await parseJsonResponse<{ recipes: ApiRecipe[] }>(response)

  return normalizeRecipeSnapshot(data.recipes)
}

export async function apiCreateBranchRecipe(
  branchId: string,
  input: RecipeApiInput
): Promise<Recipe> {
  const response = await fetch(
    `${apiBaseUrl}/branches/${encodeURIComponent(branchId)}/recipes`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      credentials: "include",
      body: JSON.stringify(input),
    }
  )
  const data = await parseJsonResponse<{ recipe: ApiRecipe }>(response)

  return normalizeRecipe(data.recipe)
}

export async function apiUpdateBranchRecipe(
  branchId: string,
  recipeId: string,
  input: RecipeApiInput
): Promise<Recipe> {
  const response = await fetch(
    `${apiBaseUrl}/branches/${encodeURIComponent(
      branchId
    )}/recipes/${encodeURIComponent(recipeId)}`,
    {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
      },
      credentials: "include",
      body: JSON.stringify(input),
    }
  )
  const data = await parseJsonResponse<{ recipe: ApiRecipe }>(response)

  return normalizeRecipe(data.recipe)
}

export async function apiDeleteBranchRecipe(
  branchId: string,
  recipeId: string
) {
  const response = await fetch(
    `${apiBaseUrl}/branches/${encodeURIComponent(
      branchId
    )}/recipes/${encodeURIComponent(recipeId)}`,
    {
      method: "DELETE",
      credentials: "include",
    }
  )

  await ensureEmptyResponse(response)
}

export async function apiPinBranchRecipe(
  branchId: string,
  recipeId: string
): Promise<ApiRecipePlan> {
  const response = await fetch(
    `${apiBaseUrl}/branches/${encodeURIComponent(
      branchId
    )}/recipes/${encodeURIComponent(recipeId)}/pin`,
    {
      method: "POST",
      credentials: "include",
    }
  )
  const data = await parseJsonResponse<{ plan: ApiRecipePlan }>(response)

  return data.plan
}

export async function apiUnpinBranchRecipe(branchId: string, recipeId: string) {
  const response = await fetch(
    `${apiBaseUrl}/branches/${encodeURIComponent(
      branchId
    )}/recipes/${encodeURIComponent(recipeId)}/unpin`,
    {
      method: "POST",
      credentials: "include",
    }
  )

  await parseJsonResponse<{ ok: boolean }>(response)
}

export async function apiCookBranchRecipePlan(branchId: string, planId: string) {
  const response = await fetch(
    `${apiBaseUrl}/branches/${encodeURIComponent(
      branchId
    )}/recipe-plans/${encodeURIComponent(planId)}/cook`,
    {
      method: "POST",
      credentials: "include",
    }
  )

  await parseJsonResponse<{ cookingRun: unknown }>(response)
}

export async function apiLogout() {
  await fetch(`${apiBaseUrl}/auth/logout`, {
    method: "POST",
    credentials: "include",
  })
}

export async function apiGetCurrentMember() {
  const response = await fetch(`${apiBaseUrl}/auth/me`, {
    method: "GET",
    credentials: "include",
  })

  if (response.status === 401) {
    return null
  }

  const data = await parseJsonResponse<ApiAuthResponse>(response)

  return normalizeAuthSession(data).member
}

export async function apiGetReportSummary(
  input: { date?: string; from?: string; to?: string } = {}
): Promise<ReportSummary> {
  const params = new URLSearchParams()

  if (input.date) {
    params.set("date", input.date)
  }

  if (input.from) {
    params.set("from", input.from)
  }

  if (input.to) {
    params.set("to", input.to)
  }

  const query = params.toString()
  const response = await fetch(`${apiBaseUrl}/reports/summary${query ? `?${query}` : ""}`, {
    method: "GET",
    credentials: "include",
  })
  const data = await parseJsonResponse<ReportSummary>(response)

  return {
    branchCount: toNumber(data.branchCount),
    branchNames: data.branchNames,
    purchaseTotal: toNumber(data.purchaseTotal),
    stockOutTotal: toNumber(data.stockOutTotal),
    cookingCount: toNumber(data.cookingCount),
    stockMovementCount: toNumber(data.stockMovementCount),
    dailyPurchases: (data.dailyPurchases ?? []).map((item) => ({
      date: item.date,
      branchId: item.branchId,
      branchName: item.branchName,
      total: toNumber(item.total),
    })),
    dailyStockOuts: (data.dailyStockOuts ?? []).map((item) => ({
      date: item.date,
      branchId: item.branchId,
      branchName: item.branchName,
      total: toNumber(item.total),
    })),
    usageReasonTotals: (data.usageReasonTotals ?? []).map((item) => ({
      reason: item.reason,
      total: toNumber(item.total),
      groupCount: toNumber(item.groupCount),
    })),
    dailyUsageReasonTotals: (data.dailyUsageReasonTotals ?? []).map((item) => ({
      date: item.date,
      branchId: item.branchId,
      branchName: item.branchName,
      reason: item.reason,
      total: toNumber(item.total),
      groupCount: toNumber(item.groupCount),
    })),
  }
}

export async function apiGetMembers(): Promise<Member[]> {
  const response = await fetch(`${apiBaseUrl}/members`, {
    method: "GET",
    credentials: "include",
  })
  const data = await parseJsonResponse<{ members: ApiMemberWithBranches[] }>(response)

  return data.members.map((member) =>
    normalizeMember(member, member.branches.map((branch) => branch.id))
  )
}

export async function apiAddMember(input: AddMemberApiInput): Promise<Member> {
  const response = await fetch(`${apiBaseUrl}/members`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify(input),
  })
  const data = await parseJsonResponse<{ member: ApiMember }>(response)

  return normalizeMember(data.member, input.branchIds)
}

export async function apiUpdateMember(
  memberId: string,
  input: UpdateMemberApiInput
): Promise<ApiMember> {
  const response = await fetch(
    `${apiBaseUrl}/members/${encodeURIComponent(memberId)}`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(input),
    }
  )
  const data = await parseJsonResponse<{ member: ApiMember }>(response)

  return data.member
}
