import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import type { ColumnDef } from "@tanstack/react-table";
import {
  LayoutGrid,
  List,
  Star,
  ChevronRight,
  Lock,
  FileSpreadsheet,
  Plus,
  Search,
  SlidersHorizontal,
} from "lucide-react";

import { ResizablePanel } from "@/components/shared/ResizablePanel";
import { KpiCard } from "@/components/shared/KpiCard";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { DataTable } from "@/components/shared/DataTable";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { Toast, type ToastState } from "@/components/shared/Toast";
import { Checkbox } from "@/components/ui/checkbox";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";

import { NavTree } from "@/components/documents/NavTree";
import { FilterChipBar, type FilterChip } from "@/components/documents/FilterChipBar";
import { CatalogRibbon } from "@/components/documents/CatalogRibbon";
import { DocumentsDonut } from "@/components/documents/DocumentsDonut";
import { DocumentCard } from "@/components/documents/DocumentCard";
import { ClaimStatusBadge } from "@/components/documents/ClaimStatusBadge";
import { DocumentRowActions } from "@/components/documents/DocumentRowActions";
import { AddDocumentModal } from "@/components/documents/AddDocumentModal";
import { BulkActionBar } from "@/components/documents/BulkActionBar";
import {
  BulkUploadDialog,
  type BulkUploadMapping,
} from "@/components/documents/BulkUploadDialog";
import { VoyageInitModal } from "@/components/documents/VoyageInitModal";
import { VoyageClosureModal } from "@/components/documents/VoyageClosureModal";

import { useVoyage } from "@/hooks/useVoyage";
import { useNavTree } from "@/hooks/useNavTree";
import { useDocumentTypes } from "@/hooks/useDocumentTypes";
import {
  useCreateDocument,
  useDeleteDocuments,
  useDocumentCatalogData,
  useSendReminder,
} from "@/hooks/useDocuments";
import { useModulePermission } from "@/hooks/usePermission";
import { cn, formatBytes, formatDateTime, formatVoyageNo } from "@/lib/utils";
import type { DocumentListItem, DocumentStatus, NavTreeNode } from "@/types/database";

type ViewMode = "table" | "card";
type GroupByMode = "group" | "status" | "none";

const STATUS_ORDER: DocumentStatus[] = [
  "overdue",
  "missing",
  "pending",
  "sufficient",
  "not_applicable",
];

const STATUS_LABEL: Record<DocumentStatus, string> = {
  sufficient: "Đủ",
  missing: "Thiếu",
  overdue: "Quá hạn",
  pending: "Chờ duyệt",
  not_applicable: "Không phát sinh",
};

const MANDATORY_LABEL: Record<MandatoryFilter, string> = {
  all: "Tất cả",
  mandatory: "Bắt buộc",
  optional: "Không bắt buộc",
};

type MandatoryFilter = "all" | "mandatory" | "optional";

/** Gắn nhánh "Nhóm chứng từ" (cấp 4) vào đúng node voyage đang xem trong cây điều hướng */
function attachGroupChildren(
  tree: NavTreeNode[],
  voyageId: string,
  groupChildren: NavTreeNode[]
): NavTreeNode[] {
  return tree.map((node) => {
    if (node.type === "voyage" && node.id === voyageId) {
      return { ...node, children: groupChildren };
    }
    if (node.children) {
      return { ...node, children: attachGroupChildren(node.children, voyageId, groupChildren) };
    }
    return node;
  });
}

export default function DocumentCatalog() {
  const { voyageId } = useParams<{ voyageId: string }>();
  const navigate = useNavigate();

  const { data: voyage, isLoading: voyageLoading } = useVoyage(voyageId);
  const { items, groups, isLoading, isError, refetch, isRefetching } =
    useDocumentCatalogData(voyageId);
  const { tree: baseTree } = useNavTree();
  const { data: allDocumentTypes = [] } = useDocumentTypes();

  const { data: canCreate = false } = useModulePermission("create");
  const { data: canEdit = false } = useModulePermission("edit");
  const { data: canDelete = false } = useModulePermission("delete");
  const { data: canPrint = false } = useModulePermission("print");
  const { data: canView = true } = useModulePermission("view");

  const createDoc = useCreateDocument(voyageId);
  const deleteDocs = useDeleteDocuments(voyageId);
  const sendReminder = useSendReminder();

  // ---- UI state ----
  const [viewMode, setViewMode] = useState<ViewMode>("table");
  const [groupByMode, setGroupByMode] = useState<GroupByMode>("group");
  const [selectedGroupId, setSelectedGroupId] = useState<string | undefined>();
  const [statusFilter, setStatusFilter] = useState<DocumentStatus | "all">("all");
  const [mandatoryFilter, setMandatoryFilter] = useState<MandatoryFilter>("all");
  const [quickSearch, setQuickSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [occurredFrom, setOccurredFrom] = useState("");
  const [occurredTo, setOccurredTo] = useState("");
  const [selectedTypeIds, setSelectedTypeIds] = useState<Set<string>>(new Set());
  const [issuerQuery, setIssuerQuery] = useState("");
  const [selectedRowIds, setSelectedRowIds] = useState<Set<string>>(new Set());
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [bulkUploadOpen, setBulkUploadOpen] = useState(false);
  const [voyageInitOpen, setVoyageInitOpen] = useState(false);
  const [closureOpen, setClosureOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<string[] | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  const readOnly = voyage?.status === "closed";

  useEffect(() => {
    const handle = window.setTimeout(() => setDebouncedSearch(quickSearch.trim()), 300);
    return () => window.clearTimeout(handle);
  }, [quickSearch]);

  // ---- Nav tree ghép nhánh Nhóm chứng từ của voyage đang xem ----
  const navTree = useMemo(() => {
    if (!voyageId || groups.length === 0) return baseTree;
    const groupChildren: NavTreeNode[] = groups.map((g) => ({
      id: g.group.id,
      label: g.group.name,
      count: g.totalCount,
      type: "group",
    }));
    return attachGroupChildren(baseTree, voyageId, groupChildren);
  }, [baseTree, voyageId, groups]);

  const selectedTreeId = selectedGroupId ?? voyageId;

  // ---- Filter áp dụng ----
  const filteredItems = useMemo(() => {
    const normalizedSearch = debouncedSearch.toLocaleLowerCase("vi");
    const normalizedIssuer = issuerQuery.trim().toLocaleLowerCase("vi");
    const typeIds = selectedTypeIds;
    return items.filter((item) => {
      if (selectedGroupId && item.document_type.group_id !== selectedGroupId) return false;
      if (statusFilter !== "all" && item.status !== statusFilter) return false;
      if (mandatoryFilter === "mandatory" && !item.mandatory) return false;
      if (mandatoryFilter === "optional" && item.mandatory) return false;
      if (typeIds.size > 0 && !typeIds.has(item.document_type_id)) return false;
      if (occurredFrom && (!item.occurred_at || item.occurred_at < occurredFrom)) return false;
      if (occurredTo && (!item.occurred_at || item.occurred_at > `${occurredTo}T23:59:59`)) {
        return false;
      }
      if (normalizedSearch) {
        const haystack = [
          item.document_type.name,
          item.document_type.form_code,
          item.current_version?.file_name,
          item.current_version?.uploaded_by_user?.full_name,
        ]
          .filter(Boolean)
          .join(" ")
          .toLocaleLowerCase("vi");
        if (!haystack.includes(normalizedSearch)) return false;
      }
      if (normalizedIssuer) {
        // TODO(cần xác nhận): bổ sung docs.extract_field.value vào data contract của màn này
        // để filter đúng đơn vị/công ty phát hành; hiện chỉ lọc tạm trên tên file/version đã fetch.
        const issuerHaystack = [item.current_version?.file_name]
          .filter(Boolean)
          .join(" ")
          .toLocaleLowerCase("vi");
        if (!issuerHaystack.includes(normalizedIssuer)) return false;
      }
      return true;
    });
  }, [
    items,
    selectedGroupId,
    statusFilter,
    mandatoryFilter,
    selectedTypeIds,
    occurredFrom,
    occurredTo,
    debouncedSearch,
    issuerQuery,
  ]);

  const chips: FilterChip[] = useMemo(() => {
    const list: FilterChip[] = [];
    if (selectedGroupId) {
      const g = groups.find((x) => x.group.id === selectedGroupId);
      if (g) list.push({ id: "group", label: `Nhóm: ${g.group.name}` });
    }
    if (statusFilter !== "all") {
      list.push({ id: "status", label: `Trạng thái: ${STATUS_LABEL[statusFilter]}` });
    }
    if (mandatoryFilter !== "all") {
      list.push({ id: "mandatory", label: `Bắt buộc: ${MANDATORY_LABEL[mandatoryFilter]}` });
    }
    if (debouncedSearch) {
      list.push({ id: "search", label: `Tìm kiếm: ${debouncedSearch}` });
    }
    if (occurredFrom || occurredTo) {
      list.push({
        id: "occurred",
        label: `Ngày phát sinh: ${occurredFrom || "…"} - ${occurredTo || "…"}`,
      });
    }
    if (selectedTypeIds.size > 0) {
      list.push({ id: "types", label: `Loại chứng từ: ${selectedTypeIds.size} loại` });
    }
    if (issuerQuery.trim()) {
      list.push({ id: "issuer", label: `Đơn vị phát hành: ${issuerQuery.trim()}` });
    }
    return list;
  }, [
    selectedGroupId,
    statusFilter,
    mandatoryFilter,
    debouncedSearch,
    occurredFrom,
    occurredTo,
    selectedTypeIds,
    issuerQuery,
    groups,
  ]);

  const handleRemoveChip = (id: string) => {
    if (id === "group") setSelectedGroupId(undefined);
    if (id === "status") setStatusFilter("all");
    if (id === "mandatory") setMandatoryFilter("all");
    if (id === "search") {
      setQuickSearch("");
      setDebouncedSearch("");
    }
    if (id === "occurred") {
      setOccurredFrom("");
      setOccurredTo("");
    }
    if (id === "types") setSelectedTypeIds(new Set());
    if (id === "issuer") setIssuerQuery("");
  };
  const handleClearFilters = () => {
    setSelectedGroupId(undefined);
    setStatusFilter("all");
    setMandatoryFilter("all");
    setQuickSearch("");
    setDebouncedSearch("");
    setOccurredFrom("");
    setOccurredTo("");
    setSelectedTypeIds(new Set());
    setIssuerQuery("");
  };

  const handleTreeSelect = (node: NavTreeNode) => {
    if (node.type === "voyage") {
      if (node.id !== voyageId) {
        navigate(`/voyages/${node.id}/documents`);
      }
      return;
    }
    if (node.type === "group") {
      setSelectedGroupId(node.id);
    }
    // year/vessel: chỉ mở rộng cây, không đổi filter bảng
  };

  // ---- Selection ----
  const toggleRow = (id: string) => {
    setSelectedRowIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };
  const clearSelection = () => setSelectedRowIds(new Set());
  const singleSelected = selectedRowIds.size === 1;

  // ---- Navigation tới Document Detail (Screen 2) ----
  const goToDetail = (doc: DocumentListItem, extra?: string) => {
    navigate(`/voyages/${voyageId}/documents/${doc.id}${extra ?? ""}`);
  };

  // ---- Row action handlers ----
  const handleView = (doc: DocumentListItem) => goToDetail(doc);
  const handleDownload = (doc: DocumentListItem) => {
    // Tạm thời dùng thẳng external_web_view_link, sẽ thay bằng
    // GET /api/documents/:id/download (proxy backend) sau — Spec_01 mục 2.2
    const url = doc.current_version?.external_web_view_link;
    if (url) window.open(url, "_blank", "noopener,noreferrer");
  };
  const handleHistory = (doc: DocumentListItem) => goToDetail(doc, "?tab=versions");
  const handleUpload = (doc: DocumentListItem) => goToDetail(doc, "?tab=versions&upload=1");
  const handleRemind = async (doc: DocumentListItem) => {
    if (!voyage?.operator_user_id) {
      setToast({ message: "Chuyến chưa có nhân viên khai thác để nhắc." });
      return;
    }
    try {
      await sendReminder.mutateAsync({
        operatorUserId: voyage.operator_user_id,
        documentId: doc.id,
        documentTypeName: doc.document_type.name,
      });
      setToast({ message: "Đã gửi nhắc nhở" });
    } catch {
      setToast({ message: "Gửi nhắc nhở thất bại, thử lại sau" });
    }
  };

  // ---- Ribbon handlers ----
  const handleAdd = () => setAddModalOpen(true);
  const handleEdit = () => {
    const id = Array.from(selectedRowIds)[0];
    const doc = items.find((i) => i.id === id);
    if (doc) goToDetail(doc, "?mode=edit");
  };
  const handleDeleteClick = () => setDeleteTarget(Array.from(selectedRowIds));
  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteDocs.mutateAsync(deleteTarget);
      setToast({ message: `Đã xoá ${deleteTarget.length} chứng từ` });
      clearSelection();
    } catch {
      setToast({ message: "Xoá thất bại, vui lòng thử lại" });
    } finally {
      setDeleteTarget(null);
    }
  };
  const handleStats = () => navigate("/dashboard");
  const handlePrint = () => navigate(`/voyages/${voyageId}/print`);
  const exportCsv = (rows: DocumentListItem[], filename: string) => {
    const header = ["Tên chứng từ", "Bắt buộc", "Số bản", "Trạng thái", "Phiên bản", "Cập nhật", "Người cập nhật"];
    const lines = rows.map((r) => [
      r.document_type.name,
      r.mandatory ? "Có" : "Không",
      String(r.copies_required),
      STATUS_LABEL[r.status],
      r.current_version ? `v${r.current_version.version_no}` : "",
      formatDateTime(r.current_version?.uploaded_at),
      r.current_version?.uploaded_by_user?.full_name ?? "",
    ]);
    const csv = [header, ...lines].map((l) => l.map((c) => `"${c}"`).join(",")).join("\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };
  const handleExportExcelAll = () => exportCsv(filteredItems, `chung-tu-${voyage?.voyage_code ?? "voyage"}.csv`);
  const handleExportExcelSelected = () =>
    exportCsv(
      items.filter((i) => selectedRowIds.has(i.id)),
      `chung-tu-da-chon-${voyage?.voyage_code ?? "voyage"}.csv`
    );
  const handleBulkUpload = () => setBulkUploadOpen(true);
  const handleBulkUploadSubmit = async (mappings: BulkUploadMapping[]) => {
    setToast({
      message: `Đã xác nhận mapping ${mappings.length} file. Chức năng lưu file sẽ dùng API upload phiên bản.`,
    });
    setBulkUploadOpen(false);
  };

  const handleAddSubmit = async (values: Parameters<typeof createDoc.mutateAsync>[0]) => {
    try {
      await createDoc.mutateAsync(values);
      setToast({ message: "Đã thêm chứng từ mới" });
      setAddModalOpen(false);
    } catch {
      setToast({ message: "Thêm chứng từ thất bại" });
    }
  };

  // ---- Table columns ----
  const allVisibleSelected =
    filteredItems.length > 0 && filteredItems.every((i) => selectedRowIds.has(i.id));

  const columns: ColumnDef<DocumentListItem, any>[] = useMemo(
    () => [
      {
        id: "select",
        size: 34,
        header: () => (
          <Checkbox
            checked={allVisibleSelected}
            onCheckedChange={(checked) => {
              setSelectedRowIds((prev) => {
                const next = new Set(prev);
                for (const item of filteredItems) {
                  if (checked) next.add(item.id);
                  else next.delete(item.id);
                }
                return next;
              });
            }}
          />
        ),
        cell: ({ row }) => (
          <Checkbox
            checked={selectedRowIds.has(row.original.id)}
            onClick={(e) => e.stopPropagation()}
            onCheckedChange={() => toggleRow(row.original.id)}
          />
        ),
      },
      {
        id: "name",
        header: "Tên chứng từ",
        accessorFn: (row) => row.document_type.name,
        cell: ({ row }) => (
          <div className="flex flex-col">
            {row.original.current_version ? (
              <button
                type="button"
                onClick={() => handleView(row.original)}
                className="text-left font-medium text-ocean-800 hover:underline"
              >
                {row.original.document_type.name}
              </button>
            ) : (
              <span className="font-medium text-text-main">{row.original.document_type.name}</span>
            )}
            {row.original.document_type.form_code && (
              <span className="text-sm text-text-sub">{row.original.document_type.form_code}</span>
            )}
          </div>
        ),
      },
      {
        id: "mandatory",
        header: "Bắt buộc",
        size: 70,
        accessorFn: (row) => row.mandatory,
        cell: ({ row }) =>
          row.original.mandatory ? (
            <Star className="h-3.5 w-3.5 fill-warning text-warning" />
          ) : (
            <Star className="h-3.5 w-3.5 text-border-strong" />
          ),
      },
      {
        id: "copies",
        header: "Số bản",
        size: 60,
        accessorFn: (row) => row.copies_required,
      },
      {
        id: "status",
        header: "Trạng thái",
        size: 130,
        accessorFn: (row) => row.effective_status,
        cell: ({ row }) =>
          row.original.is_claim_group ? (
            <ClaimStatusBadge status={row.original.effective_status as any} />
          ) : (
            <StatusBadge status={row.original.effective_status} />
          ),
      },
      {
        id: "version",
        header: "Phiên bản",
        size: 80,
        cell: ({ row }) =>
          row.original.current_version ? (
            <span className="inline-flex items-center rounded-pill bg-ocean-100 px-2 py-0.5 text-sm font-medium text-ocean-800">
              v{row.original.current_version.version_no}
            </span>
          ) : (
            <span className="text-sm text-text-sub">—</span>
          ),
      },
      {
        id: "updated",
        header: "Cập nhật",
        size: 140,
        accessorFn: (row) => row.current_version?.uploaded_at,
        cell: ({ row }) => formatDateTime(row.original.current_version?.uploaded_at),
      },
      {
        id: "updated_by",
        header: "Người cập nhật",
        size: 150,
        cell: ({ row }) => (
          <span className="truncate">
            {row.original.current_version?.uploaded_by_user?.full_name ?? "—"}
          </span>
        ),
      },
      {
        id: "actions",
        header: "Thao tác",
        size: 110,
        cell: ({ row }) => (
          <DocumentRowActions
            doc={row.original}
            canView={canView}
            canEdit={canEdit}
            readOnly={!!readOnly}
            onView={handleView}
            onDownload={handleDownload}
            onHistory={handleHistory}
            onUpload={handleUpload}
            onRemind={handleRemind}
          />
        ),
      },
    ],
    [selectedRowIds, allVisibleSelected, filteredItems, canView, canEdit, readOnly]
  );

  // ---- Group header renderer (theo rule tô màu C1.1) ----
  const groupSummaryById = useMemo(() => {
    const byGroup = new Map<string, DocumentListItem[]>();
    for (const item of filteredItems) {
      const gid = item.document_type.group_id;
      if (!byGroup.has(gid)) byGroup.set(gid, []);
      byGroup.get(gid)!.push(item);
    }
    return new Map(
      groups.map((g) => {
        const groupItems = byGroup.get(g.group.id) ?? [];
        const countable = groupItems.filter((i) => i.effective_status !== "not_applicable");
        return [
          g.group.id,
          {
            ...g,
            sufficientCount: countable.filter(
              (i) =>
                i.effective_status === "sufficient" ||
                i.effective_status === "settled" ||
                i.effective_status === "closed"
            ).length,
            totalCount: countable.length,
            hasOverdue: groupItems.some((i) => i.effective_status === "overdue"),
            hasMissing: groupItems.some((i) => i.effective_status === "missing"),
          },
        ];
      })
    );
  }, [groups, filteredItems]);

  const renderGroupHeader = (params: { groupKey: string; rows: DocumentListItem[] }) => {
    if (groupByMode === "status") {
      const status = params.groupKey as DocumentStatus;
      return (
        <span className="flex items-center gap-2 text-md font-semibold">
          {STATUS_LABEL[status] ?? status}
          <span className="rounded-pill bg-white px-1.5 text-sm font-medium text-text-sub">
            {params.rows.length}
          </span>
        </span>
      );
    }
    const summary = groupSummaryById.get(params.groupKey);
    const isClaim = summary?.group.name === "Khiếu nại";
    let tone: "danger" | "warning" | "success" | "info" = "success";
    if (isClaim) tone = "info";
    else if (summary?.hasOverdue) tone = "danger";
    else if (summary?.hasMissing) tone = "warning";
    return (
      <span className="flex items-center gap-2 text-md font-semibold">
        {summary?.group.name ?? params.groupKey}
        <span
          className={cn(
            "rounded-pill px-1.5 py-0.5 text-sm font-medium",
            tone === "danger" && "bg-danger-bg text-danger",
            tone === "warning" && "bg-warning-bg text-warning",
            tone === "success" && "bg-success-bg text-success",
            tone === "info" && "bg-info-bg text-info"
          )}
        >
          {summary?.sufficientCount ?? 0}/{summary?.totalCount ?? 0}{" "}
          {isClaim ? "phát sinh" : "đủ"}
        </span>
      </span>
    );
  };

  const effectiveGroupBy =
    groupByMode === "group"
      ? "document_type.group_id"
      : groupByMode === "status"
      ? "status"
      : undefined;

  const getGroupKey =
    groupByMode === "group"
      ? (row: DocumentListItem) => row.document_type.group_id
      : groupByMode === "status"
      ? (row: DocumentListItem) => row.status
      : undefined;

  const groupOrder =
    groupByMode === "group"
      ? groups.map((g) => g.group.id)
      : groupByMode === "status"
      ? STATUS_ORDER
      : undefined;

  // ---- KPI ----
  const visibleStatusCounts = useMemo(() => {
    const counts: Record<DocumentStatus, number> = {
      sufficient: 0,
      missing: 0,
      pending: 0,
      overdue: 0,
      not_applicable: 0,
    };
    for (const item of filteredItems) {
      counts[item.status] += 1;
    }
    return counts;
  }, [filteredItems]);

  const selectedItems = useMemo(
    () => items.filter((i) => selectedRowIds.has(i.id)),
    [items, selectedRowIds]
  );

  const mandatoryItems = filteredItems.filter((i) => i.mandatory);
  const mandatorySufficient = mandatoryItems.filter((i) => i.status === "sufficient").length;
  const totalVersionsApprox = filteredItems.reduce(
    (sum, i) => sum + (i.current_version?.version_no ?? 0),
    0
  );
  const totalBytes = filteredItems.reduce((sum, i) => sum + (i.current_version?.file_size_bytes ?? 0), 0);
  const hasSizeData = filteredItems.some((i) => i.current_version?.file_size_bytes);

  if (isError) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 text-text-sub">
        <p>Không tải được danh mục chứng từ — kiểm tra kết nối hoặc quyền truy cập.</p>
        <button
          onClick={() => refetch()}
          className="rounded-md bg-ocean-700 px-3 py-1.5 text-md text-white hover:bg-ocean-800"
        >
          Thử lại
        </button>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col">
      {/* Breadcrumb strip */}
      <div className="flex items-center gap-1.5 border-b border-border-base bg-white px-4 py-2 text-md text-text-sub">
        <span>Chứng từ chuyến đi</span>
        <ChevronRight className="h-3 w-3" />
        <span className="font-medium text-text-main">
          {voyageLoading ? "…" : voyage?.vessel?.name ?? "—"}
        </span>
        <ChevronRight className="h-3 w-3" />
        <span className="font-medium text-text-main">
          {voyageLoading ? "…" : `Chuyến ${voyage?.voyage_code}`}
        </span>
        {voyage?.voyage_no && (
          <span className="text-sm text-text-sub">({formatVoyageNo(voyage.voyage_no)})</span>
        )}
      </div>

      {readOnly && (
        <div className="flex items-center gap-2 bg-danger-bg px-4 py-2 text-md font-medium text-danger">
          <Lock className="h-3.5 w-3.5" />
          Hồ sơ đã đóng — chỉ đọc
        </div>
      )}

      <CatalogRibbon
        canCreate={canCreate}
        canEdit={canEdit}
        canDelete={canDelete}
        canPrint={canPrint}
        hasSelection={selectedRowIds.size > 0}
        singleSelected={singleSelected}
        readOnly={!!readOnly}
        onAdd={handleAdd}
        onEdit={handleEdit}
        onDelete={handleDeleteClick}
        onRefresh={() => refetch()}
        onStats={handleStats}
        onPrint={handlePrint}
        onExportExcel={handleExportExcelAll}
        onCloseVoyage={() => setClosureOpen(true)}
      />

      <div className="flex min-h-0 flex-1">
        {/* Sidebar trái resizable */}
        <ResizablePanel min={190} max={420} defaultWidth={270} className="border-r bg-white">
          <Tabs
            value="tree"
            className="flex h-full flex-col"
          >
            <div className="flex shrink-0 items-center justify-between px-2 pt-1.5">
              <TabsList>
                <TabsTrigger value="tree">Cây thư mục</TabsTrigger>
              </TabsList>
              {canCreate && !readOnly && (
                <button
                  onClick={() => setVoyageInitOpen(true)}
                  title="Khởi tạo chuyến đi"
                  className="flex h-6 w-6 items-center justify-center rounded-md text-text-sub hover:bg-bg-strip hover:text-ocean-700"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            <TabsContent value="tree" className="min-h-0 flex-1 overflow-auto p-1.5">
              <NavTree nodes={navTree} selectedId={selectedTreeId} onSelect={handleTreeSelect} />
            </TabsContent>
          </Tabs>
        </ResizablePanel>

        {/* Nội dung chính */}
        <div className="flex min-w-0 flex-1 flex-col gap-3 overflow-auto p-3">
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative min-w-64 flex-1">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-text-sub" />
                <input
                  value={quickSearch}
                  onChange={(event) => setQuickSearch(event.target.value)}
                  className="h-8 w-full rounded-md border border-border-base bg-white pl-8 pr-3 text-md text-text-main outline-none focus:border-ocean-600"
                  placeholder="Tìm tên chứng từ, số vận đơn, số hợp đồng"
                  aria-label="Tìm kiếm nhanh chứng từ"
                />
              </div>

              <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as DocumentStatus | "all")}>
                <SelectTrigger className="w-44">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Trạng thái: Tất cả</SelectItem>
                  {STATUS_ORDER.map((status) => (
                    <SelectItem key={status} value={status}>
                      Trạng thái: {STATUS_LABEL[status]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select value={mandatoryFilter} onValueChange={(v) => setMandatoryFilter(v as MandatoryFilter)}>
                <SelectTrigger className="w-44">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Bắt buộc: Tất cả</SelectItem>
                  <SelectItem value="mandatory">Bắt buộc</SelectItem>
                  <SelectItem value="optional">Không bắt buộc</SelectItem>
                </SelectContent>
              </Select>

              <button
                type="button"
                onClick={() => setAdvancedOpen((value) => !value)}
                className={cn(
                  "inline-flex h-8 items-center gap-1.5 rounded-md border border-border-base bg-white px-3 text-md text-text-main hover:bg-bg-strip",
                  advancedOpen && "border-ocean-600 text-ocean-700"
                )}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                Lọc nâng cao
              </button>
            </div>

            {advancedOpen && (
              <div className="grid gap-3 rounded-md border border-border-base bg-white p-3 md:grid-cols-[1fr_1fr_1.4fr]">
                <div className="grid grid-cols-2 gap-2">
                  <label className="text-sm font-medium text-text-main">
                    Từ ngày
                    <input
                      type="date"
                      value={occurredFrom}
                      onChange={(event) => setOccurredFrom(event.target.value)}
                      className="mt-1 h-8 w-full rounded-md border border-border-base px-2 text-md"
                    />
                  </label>
                  <label className="text-sm font-medium text-text-main">
                    Đến ngày
                    <input
                      type="date"
                      value={occurredTo}
                      onChange={(event) => setOccurredTo(event.target.value)}
                      className="mt-1 h-8 w-full rounded-md border border-border-base px-2 text-md"
                    />
                  </label>
                </div>

                <label className="text-sm font-medium text-text-main">
                  Đơn vị/công ty phát hành
                  <input
                    value={issuerQuery}
                    onChange={(event) => setIssuerQuery(event.target.value)}
                    className="mt-1 h-8 w-full rounded-md border border-border-base px-2 text-md"
                    placeholder="Nhập tên đơn vị"
                  />
                </label>

                <div>
                  <p className="mb-1 text-sm font-medium text-text-main">Loại chứng từ cụ thể</p>
                  <div className="max-h-24 overflow-auto rounded-md border border-border-base bg-bg-panel p-2">
                    {allDocumentTypes.map((type) => (
                      <label key={type.id} className="flex items-center gap-2 py-1 text-sm text-text-main">
                        <Checkbox
                          checked={selectedTypeIds.has(type.id)}
                          onCheckedChange={(checked) => {
                            setSelectedTypeIds((previous) => {
                              const next = new Set(previous);
                              if (checked) next.add(type.id);
                              else next.delete(type.id);
                              return next;
                            });
                          }}
                        />
                        <span className="truncate">{type.name}</span>
                      </label>
                    ))}
                  </div>
                </div>
              </div>
            )}

            <FilterChipBar chips={chips} onRemove={handleRemoveChip} onClearAll={handleClearFilters} />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="flex overflow-hidden rounded-md border border-border-base">
                <button
                  onClick={() => setViewMode("table")}
                  className={cn(
                    "flex items-center gap-1.5 px-2.5 py-1.5 text-md",
                    viewMode === "table" ? "bg-ocean-700 text-white" : "bg-white text-text-sub"
                  )}
                >
                  <List className="h-3.5 w-3.5" />
                  Bảng
                </button>
                <button
                  onClick={() => setViewMode("card")}
                  className={cn(
                    "flex items-center gap-1.5 px-2.5 py-1.5 text-md",
                    viewMode === "card" ? "bg-ocean-700 text-white" : "bg-white text-text-sub"
                  )}
                >
                  <LayoutGrid className="h-3.5 w-3.5" />
                  Thẻ
                </button>
              </div>

              <Select value={groupByMode} onValueChange={(v) => setGroupByMode(v as GroupByMode)}>
                <SelectTrigger className="w-44">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="group">Nhóm theo: Nhóm chứng từ</SelectItem>
                  <SelectItem value="status">Nhóm theo: Trạng thái</SelectItem>
                  <SelectItem value="none">Không nhóm</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <span className="text-md text-text-sub">
              {filteredItems.length} chứng từ{isRefetching ? " · đang tải…" : ""}
            </span>
          </div>

          {selectedRowIds.size > 0 && (
            <BulkActionBar
              selectedCount={selectedRowIds.size}
              onExportExcel={handleExportExcelSelected}
              onBulkUpload={handleBulkUpload}
              onClear={clearSelection}
              disabled={!!readOnly}
            />
          )}

          {isLoading ? (
            <div className="flex-1 animate-pulse rounded-lg bg-white" style={{ minHeight: 300 }} />
          ) : filteredItems.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-border-base bg-white p-10 text-center">
              <FileSpreadsheet className="h-8 w-8 text-text-sub" />
              <p className="text-md font-medium text-text-main">Chưa có chứng từ nào</p>
              <p className="text-sm text-text-sub">
                {items.length > 0
                  ? "Không có chứng từ khớp bộ lọc hiện tại."
                  : "Khởi tạo danh mục theo mẫu để bắt đầu."}
              </p>
            </div>
          ) : viewMode === "table" ? (
            <DataTable
              columns={columns}
              data={filteredItems}
              groupBy={effectiveGroupBy}
              getGroupKey={getGroupKey}
              groupOrder={groupOrder}
              renderGroupHeader={renderGroupHeader}
              collapseStorageKey={
                effectiveGroupBy ? `dvp:catalog:collapsed:${voyageId}:${effectiveGroupBy}` : undefined
              }
              rowKey={(row) => row.id}
              selectedIds={selectedRowIds}
              className="flex-1"
            />
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {filteredItems.map((doc) => (
                <DocumentCard
                  key={doc.id}
                  doc={doc}
                  selected={selectedRowIds.has(doc.id)}
                  onToggleSelect={toggleRow}
                  onOpen={handleView}
                  canView={canView}
                  canEdit={canEdit}
                  readOnly={!!readOnly}
                  onView={handleView}
                  onDownload={handleDownload}
                  onHistory={handleHistory}
                  onUpload={handleUpload}
                  onRemind={handleRemind}
                />
              ))}
            </div>
          )}
        </div>

        {/* Panel phải cố định — donut + KPI */}
        <div className="w-stats-panel shrink-0 overflow-auto border-l border-border-base bg-white p-3">
          <h3 className="mb-2 text-md font-semibold text-text-main">Tổng quan trạng thái</h3>
          <DocumentsDonut counts={visibleStatusCounts} />

          <div className="mt-4 flex flex-col gap-2">
            <KpiCard
              icon={<Star className="h-4 w-4" />}
              label="Bắt buộc đã đủ"
              value={`${mandatorySufficient}/${mandatoryItems.length}`}
            />
            <KpiCard
              icon={<List className="h-4 w-4" />}
              label="Tổng phiên bản"
              value={totalVersionsApprox}
            />
            <KpiCard
              icon={<FileSpreadsheet className="h-4 w-4" />}
              label="Tổng dung lượng"
              value={hasSizeData ? formatBytes(totalBytes) : "—"}
            />
          </div>
        </div>
      </div>

      <AddDocumentModal
        open={addModalOpen}
        onOpenChange={setAddModalOpen}
        documentTypes={allDocumentTypes}
        existingTypeIds={new Set(items.map((i) => i.document_type_id))}
        onSubmit={handleAddSubmit}
        isSubmitting={createDoc.isPending}
      />

      <BulkUploadDialog
        open={bulkUploadOpen}
        onOpenChange={setBulkUploadOpen}
        documents={selectedItems}
        onSubmit={handleBulkUploadSubmit}
      />

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(v) => !v && setDeleteTarget(null)}
        title="Xoá chứng từ đã chọn?"
        description={`Bạn sắp xoá ${deleteTarget?.length ?? 0} chứng từ đã chọn. Hành động này có thể hoàn tác trong ít phút qua log hệ thống.`}
        confirmLabel="Xoá"
        destructive
        onConfirm={confirmDelete}
        isLoading={deleteDocs.isPending}
      />

      <VoyageInitModal open={voyageInitOpen} onOpenChange={setVoyageInitOpen} />

      {voyageId && (
        <VoyageClosureModal
          voyageId={voyageId}
          open={closureOpen}
          onOpenChange={setClosureOpen}
        />
      )}

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
