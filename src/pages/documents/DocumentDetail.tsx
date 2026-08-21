import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { FormProvider, useForm } from "react-hook-form";
import { ChevronRight, Lock } from "lucide-react";

import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { Toast, type ToastState } from "@/components/shared/Toast";
import { DocumentViewer } from "@/components/shared/DocumentViewer";
import { StatusBadge } from "@/components/shared/StatusBadge";

import { DetailRibbon, type DetailMode } from "@/components/documents/DetailRibbon";
import { GeneralInfoTab } from "@/components/documents/GeneralInfoTab";
import { ExtractFieldsTab } from "@/components/documents/ExtractFieldsTab";
import { VersionsTab } from "@/components/documents/VersionsTab";
import { OcrTab } from "@/components/documents/OcrTab";
import { ClaimFieldGroup } from "@/components/documents/ClaimFieldGroup";
import { ShareModal } from "@/components/documents/ShareModal";
import { CompareModal } from "@/components/documents/CompareModal";

import { useVoyage } from "@/hooks/useVoyage";
import { useDocumentTypes } from "@/hooks/useDocumentTypes";
import { useModulePermission, usePermission } from "@/hooks/usePermission";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { useOcrSearch } from "@/hooks/useOcrSearch";
import {
  useCreateVersion,
  useDocumentDetail,
  useSaveExtractFields,
  useShareDocument,
  useUpdateDocument,
  useUpsertClaim,
  useVersionFileUrl,
  resolveVersionFileUrl,
  type ExtractFieldSlot,
} from "@/hooks/useDocumentDetail";
import { useCreateDocument, useDeleteDocuments } from "@/hooks/useDocuments";
import { supabase } from "@/lib/supabase";

import {
  documentFormSchema,
  emptyDocumentFormValues,
  type DocumentFormValues,
} from "@/pages/documents/documentFormSchema";
import type { ClaimRow, DocumentVersionRow } from "@/types/database";

type TabKey = "general" | "extract" | "versions" | "ocr";

export default function DocumentDetail() {
  const { voyageId, documentId: routeDocId } = useParams<{
    voyageId: string;
    documentId: string;
  }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const isAddMode = routeDocId === "new";
  const documentId = isAddMode ? undefined : routeDocId;

  const { data: voyage } = useVoyage(voyageId);
  const { data: allDocumentTypes = [] } = useDocumentTypes();
  const { data: currentUser } = useCurrentUser();

  const { data: canCreate = false } = useModulePermission("create");
  const { data: canEdit = false } = useModulePermission("edit");
  const { data: canDelete = false } = useModulePermission("delete");
  const { data: canView = true } = useModulePermission("view");
  const { data: canPrint = false } = useModulePermission("print");

  const detail = useDocumentDetail(documentId);
  const readOnly = voyage?.status === "closed";

  // ---- Form chính (react-hook-form + zod, validate thủ công khi Lưu) ----
  const methods = useForm<DocumentFormValues>({ defaultValues: emptyDocumentFormValues });
  const { reset, getValues, setError, clearErrors } = methods;

  const documentTypeId = detail.data?.document.document_type_id ?? null;
  const selectedNewTypeId = isAddMode ? methods.watch("document_type_id") || null : null;

  const { data: canViewDocument = false } = usePermission("view", {
    documentTypeId: documentTypeId ?? undefined,
  });
  const { data: canEditDocument = false } = usePermission("edit", {
    documentTypeId: documentTypeId ?? undefined,
  });
  const { data: canDeleteDocument = false } = usePermission("delete", {
    documentTypeId: documentTypeId ?? undefined,
  });
  const { data: canPrintDocument = false } = usePermission("print", {
    documentTypeId: documentTypeId ?? undefined,
  });
  const { data: canCreateSelectedType = false } = usePermission("create", {
    documentTypeId: selectedNewTypeId ?? undefined,
  });

  // ---- Mode ----
  const initialMode: DetailMode = isAddMode ? "adding" : searchParams.get("mode") === "edit" ? "editing" : "view";
  const [mode, setMode] = useState<DetailMode>(initialMode);

  // ---- State phụ: trích yếu, khiếu nại, tab, version đang xem, modal ----
  const [extractSlots, setExtractSlots] = useState<ExtractFieldSlot[]>([]);
  const [claimDraft, setClaimDraft] = useState<Partial<ClaimRow>>({});
  const [activeTab, setActiveTab] = useState<TabKey>(
    (searchParams.get("tab") as TabKey) ?? "general"
  );
  const [selectedVersionId, setSelectedVersionId] = useState<string | undefined>();
  const [shareOpen, setShareOpen] = useState(false);
  const [compareOpen, setCompareOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [cancelConfirmOpen, setCancelConfirmOpen] = useState(false);
  const [routeLeaveConfirmOpen, setRouteLeaveConfirmOpen] = useState(false);
  const [pendingNavigation, setPendingNavigation] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isDirty, setIsDirty] = useState(false);

  // Nạp dữ liệu vào form khi tải xong / khi bắt đầu edit
  useEffect(() => {
    if (isAddMode) {
      reset(emptyDocumentFormValues);
      setExtractSlots([]);
      setClaimDraft({});
      setSelectedVersionId(undefined);
      setIsDirty(false);
      return;
    }
    if (!detail.data) return;
    const { document } = detail.data;
    reset({
      document_type_id: document.document_type_id,
      mandatory: document.mandatory,
      copies_required: document.copies_required,
      occurred_at: document.occurred_at ?? "",
      expires_at: document.expires_at ?? "",
    });
    setExtractSlots(detail.extractFieldSlots);
    setClaimDraft(detail.data.claim ?? { claim_type: "hull_machinery", status: "not_applicable" });
    setSelectedVersionId((prev) => prev ?? detail.data.versions.find((v) => v.is_current)?.id ?? detail.data.versions[0]?.id);
    setIsDirty(false);
  }, [detail.data, isAddMode]); // eslint-disable-line react-hooks/exhaustive-deps

  const selectedVersion: DocumentVersionRow | undefined = useMemo(
    () => detail.data?.versions.find((v) => v.id === selectedVersionId),
    [detail.data, selectedVersionId]
  );
  const { data: previewUrl } = useVersionFileUrl(selectedVersion ?? null);
  const ocrSearch = useOcrSearch(selectedVersion?.ocr_text);

  // ---- Mutations ----
  const updateDoc = useUpdateDocument(documentId);
  const saveExtractFields = useSaveExtractFields(documentId);
  const upsertClaim = useUpsertClaim(documentId);
  const createVersion = useCreateVersion(documentId);
  const shareDoc = useShareDocument();
  const createDoc = useCreateDocument(voyageId);
  const deleteDocs = useDeleteDocuments(voyageId);

  const isClaimGroup = detail.data?.isClaimGroup ?? false;
  const versions = detail.data?.versions ?? [];
  const canCompare = versions.length >= 2;
  const saving = updateDoc.isPending || saveExtractFields.isPending || upsertClaim.isPending || createDoc.isPending;
  const scopedCanView = isAddMode ? canView : canView && canViewDocument;
  const scopedCanEdit = !isAddMode && canEdit && canEditDocument;
  const scopedCanDelete = !isAddMode && canDelete && canDeleteDocument;
  const scopedCanPrint = canPrint || canPrintDocument;
  const scopedCanCreate = canCreate && (selectedNewTypeId ? canCreateSelectedType : true);

  // ---- Handlers: mode ----
  const enterEdit = () => setMode("editing");
  const enterAdd = () => guardedNavigate(`/voyages/${voyageId}/documents/new`);

  const revertAndExit = () => {
    if (detail.data) {
      const { document } = detail.data;
      reset({
        document_type_id: document.document_type_id,
        mandatory: document.mandatory,
        copies_required: document.copies_required,
        occurred_at: document.occurred_at ?? "",
        expires_at: document.expires_at ?? "",
      });
      setExtractSlots(detail.extractFieldSlots);
      setClaimDraft(detail.data.claim ?? {});
    }
    setIsDirty(false);
    if (isAddMode) navigate(`/voyages/${voyageId}/documents`);
    else setMode("view");
  };

  const dirty = methods.formState.isDirty || isDirty;
  const shouldBlockNavigation = (mode === "editing" || mode === "adding") && dirty;

  function guardedNavigate(to: string) {
    if (shouldBlockNavigation) {
      setPendingNavigation(to);
      setRouteLeaveConfirmOpen(true);
      return;
    }
    navigate(to);
  }

  const handleCancel = () => {
    if (dirty) setCancelConfirmOpen(true);
    else revertAndExit();
  };

  const handleSave = async () => {
    clearErrors();
    const raw = getValues();
    const parsed = documentFormSchema.safeParse(raw);
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        setError(issue.path[0] as keyof DocumentFormValues, { message: issue.message });
      }
      setActiveTab("general");
      return;
    }

    try {
      if (isAddMode) {
        if (!scopedCanCreate) {
          setError("document_type_id", { message: "Bạn không có quyền tạo loại chứng từ này" });
          setActiveTab("general");
          return;
        }
        const created = await createDoc.mutateAsync({
          document_type_id: parsed.data.document_type_id,
          mandatory: parsed.data.mandatory,
          copies_required: parsed.data.copies_required,
        });
        if (parsed.data.occurred_at || parsed.data.expires_at) {
          await patchOccurredExpiresDates(created.id, {
            occurred_at: parsed.data.occurred_at || null,
            expires_at: parsed.data.expires_at || null,
          });
        }
        setToast({ message: "Đã thêm chứng từ mới" });
        navigate(`/voyages/${voyageId}/documents/${created.id}`);
        return;
      }

      await updateDoc.mutateAsync({
        mandatory: parsed.data.mandatory,
        copies_required: parsed.data.copies_required,
        occurred_at: parsed.data.occurred_at || null,
        expires_at: parsed.data.expires_at || null,
        updated_by: currentUser?.id,
      });
      await saveExtractFields.mutateAsync(extractSlots);
      if (isClaimGroup) {
        await upsertClaim.mutateAsync(claimDraft);
      }
      reset(parsed.data);
      setIsDirty(false);
      setMode("view");
      setToast({ message: "Đã lưu thay đổi" });
    } catch (err) {
      setToast({ message: err instanceof Error ? err.message : "Lưu thất bại, thử lại sau" });
    }
  };

  // Helper nhỏ để PATCH document vừa tạo (occurred_at/expires_at) ngay sau khi POST thành công —
  // tránh phải mount lại useUpdateDocument với id khác giữa chừng.
  async function patchOccurredExpiresDates(
    id: string,
    patch: { occurred_at: string | null; expires_at: string | null }
  ) {
    await supabase.schema("docs").from("document").update(patch).eq("id", id);
  }

  const handleDelete = async () => {
    if (!documentId) return;
    try {
      await deleteDocs.mutateAsync([documentId]);
      setToast({ message: "Đã xoá chứng từ" });
      navigate(`/voyages/${voyageId}/documents`);
    } catch {
      setToast({ message: "Xoá thất bại" });
    } finally {
      setDeleteOpen(false);
    }
  };

  const handleUploadFile = async (file: File) => {
    setUploadError(null);
    try {
      const result = await createVersion.mutateAsync({
        file,
        existingVersions: versions,
        uploadedBy: currentUser?.id ?? null,
      });
      setSelectedVersionId(result.version.id);
      setToast({ message: `Đã tải lên phiên bản v${result.version.version_no}` });
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Tải lên thất bại");
    }
  };

  const handleDownload = async (version: DocumentVersionRow | undefined = selectedVersion) => {
    try {
      const url = await resolveVersionFileUrl(version);
      if (url) window.open(url, "_blank", "noopener,noreferrer");
    } catch {
      setToast({ message: "Không lấy được liên kết tải xuống" });
    }
  };

  const handleShareConfirm = async (user: { id: string; full_name: string }) => {
    if (!documentId || !detail.data) return;
    try {
      await shareDoc.mutateAsync({
        userId: user.id,
        documentId,
        documentTypeName: detail.data.documentType.name,
      });
      setToast({ message: `Đã chia sẻ với ${user.full_name}` });
      setShareOpen(false);
    } catch {
      setToast({ message: "Chia sẻ thất bại" });
    }
  };

  // ---- Cảnh báo mất dữ liệu khi rời trang lúc đang edit (Spec_02 mục 7) ----
  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if ((mode === "editing" || mode === "adding") && dirty) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [mode, dirty]);

  const handleTabChange = (v: string) => {
    setActiveTab(v as TabKey);
  };

  if (!isAddMode && detail.isError) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 text-text-sub">
        <p>Không tải được chứng từ — kiểm tra kết nối hoặc quyền truy cập.</p>
        <button
          onClick={() => detail.refetch()}
          className="rounded-md bg-ocean-700 px-3 py-1.5 text-md text-white hover:bg-ocean-800"
        >
          Thử lại
        </button>
      </div>
    );
  }

  const documentType = isAddMode
    ? allDocumentTypes.find((t) => t.id === methods.watch("document_type_id"))
    : detail.data?.documentType;

  return (
    <FormProvider {...methods}>
      <form
        className="flex h-full flex-col"
        onSubmit={(e) => e.preventDefault()}
      >
        {/* Breadcrumb */}
        <div className="flex items-center gap-1.5 border-b border-border-base bg-white px-4 py-2 text-md text-text-sub">
          <button
            onClick={() => guardedNavigate(`/voyages/${voyageId}/documents`)}
            className="hover:underline"
          >
            Chứng từ chuyến đi
          </button>
          <ChevronRight className="h-3 w-3" />
          <span className="font-medium text-text-main">{voyage?.voyage_code ?? "…"}</span>
          <ChevronRight className="h-3 w-3" />
          <span className="font-medium text-text-main">
            {isAddMode ? "Thêm mới chứng từ" : documentType?.name ?? "…"}
          </span>
          {!isAddMode && detail.data && (
            <span className="ml-2">
              <StatusBadge status={detail.data.document.status} />
            </span>
          )}
        </div>

        {readOnly && (
          <div className="flex items-center gap-2 bg-danger-bg px-4 py-2 text-md font-medium text-danger">
            <Lock className="h-3.5 w-3.5" />
            Hồ sơ đã đóng — chỉ đọc
          </div>
        )}

        <DetailRibbon
          mode={mode}
          canCreate={canCreate}
          canEdit={scopedCanEdit}
          canDelete={scopedCanDelete}
          canView={scopedCanView}
          canPrint={scopedCanPrint}
          readOnly={!!readOnly}
          canCompare={scopedCanView && canCompare}
          saving={saving}
          onAdd={enterAdd}
          onEdit={enterEdit}
          onSave={handleSave}
          onCancel={handleCancel}
          onDelete={() => setDeleteOpen(true)}
          onAddVersion={() => setActiveTab("versions")}
          onDownload={() => handleDownload()}
          onCompare={() => setCompareOpen(true)}
          onPrint={() => guardedNavigate(`/voyages/${voyageId}/print?documentId=${documentId}`)}
          onShare={() => setShareOpen(true)}
        />

        <div className="flex min-h-0 flex-1">
          {/* Cột trái ~40% */}
          <div className="flex w-[40%] min-w-[360px] flex-col overflow-hidden border-r border-border-base bg-white">
            <Tabs value={activeTab} onValueChange={handleTabChange} className="flex h-full flex-col">
              <TabsList className="shrink-0 px-3 pt-2">
                <TabsTrigger value="general">Thông tin chung</TabsTrigger>
                <TabsTrigger value="extract">Trích yếu</TabsTrigger>
                <TabsTrigger value="versions">Phiên bản</TabsTrigger>
                <TabsTrigger value="ocr">Nội dung OCR</TabsTrigger>
              </TabsList>

              <div className="min-h-0 flex-1 overflow-auto p-3.5">
                <TabsContent value="general" className="m-0">
                  <GeneralInfoTab
                    mode={mode}
                    status={detail.data?.document.status ?? "missing"}
                    documentType={documentType}
                    allDocumentTypes={allDocumentTypes}
                    vesselName={voyage?.vessel?.name}
                    voyageCode={voyage?.voyage_code}
                    createdAt={detail.data?.document.created_at}
                    createdByUser={detail.data?.createdByUser}
                    updatedAt={detail.data?.document.updated_at}
                    updatedByUser={detail.data?.updatedByUser}
                  />
                  {isClaimGroup && !isAddMode && (
                    <div className="mt-4">
                      <ClaimFieldGroup
                        mode={mode}
                        value={claimDraft}
                        onChange={(patch) => {
                          setClaimDraft((prev) => ({ ...prev, ...patch }));
                          setIsDirty(true);
                        }}
                      />
                    </div>
                  )}
                </TabsContent>

                <TabsContent value="extract" className="m-0">
                  <ExtractFieldsTab
                    mode={mode}
                    slots={extractSlots}
                    onChangeValue={(i, v) => {
                      setExtractSlots((prev) => prev.map((s, idx) => (idx === i ? { ...s, value: v } : s)));
                      setIsDirty(true);
                    }}
                    onChangeLabel={(i, l) => {
                      setExtractSlots((prev) =>
                        prev.map((s, idx) => (idx === i ? { ...s, custom_label: l, label: l } : s))
                      );
                      setIsDirty(true);
                    }}
                    onAddCustomField={() => {
                      setExtractSlots((prev) => [
                        ...prev,
                        {
                          template_id: null,
                          custom_label: "",
                          label: "",
                          value: "",
                          is_required: false,
                          data_type: "text",
                          display_order: prev.length + 1,
                          isCustom: true,
                        },
                      ]);
                      setIsDirty(true);
                    }}
                    onRemoveCustomField={(i) => {
                      setExtractSlots((prev) => prev.filter((_, idx) => idx !== i));
                      setIsDirty(true);
                    }}
                  />
                </TabsContent>

                <TabsContent value="versions" className="m-0">
                  <VersionsTab
                    versions={versions}
                    canView={scopedCanView}
                    canEdit={scopedCanEdit}
                    readOnly={!!readOnly}
                    selectedVersionId={selectedVersionId}
                    onSelectVersion={(v) => setSelectedVersionId(v.id)}
                    onDownloadVersion={(v) => handleDownload(v)}
                    onUploadFile={handleUploadFile}
                    uploading={createVersion.isPending}
                    uploadError={uploadError}
                  />
                </TabsContent>

                <TabsContent value="ocr" className="m-0">
                  <OcrTab
                    ocrStatus={selectedVersion?.ocr_status ?? "not_required"}
                    ocrText={selectedVersion?.ocr_text ?? null}
                    ocrConfidence={selectedVersion?.ocr_confidence ?? null}
                    search={ocrSearch}
                  />
                </TabsContent>
              </div>
            </Tabs>
          </div>

          {/* Cột phải ~60% — DocumentViewer */}
          <div className="min-w-0 flex-1 p-3">
            <DocumentViewer
              fileUrl={previewUrl ?? null}
              mimeType={selectedVersion?.mime_type ?? null}
              title={selectedVersion ? `v${selectedVersion.version_no} — ${selectedVersion.file_name}` : undefined}
              badge={
                selectedVersion?.is_current ? (
                  <span className="rounded-pill bg-success-bg px-2 py-0.5 text-sm font-medium text-success">
                    Hiện hành
                  </span>
                ) : selectedVersion ? (
                  <span className="rounded-pill bg-neutral-bg px-2 py-0.5 text-sm font-medium text-neutral">
                    Đã thay thế
                  </span>
                ) : undefined
              }
              ocrSearch={ocrSearch}
              onDownload={previewUrl ? () => handleDownload() : undefined}
              className="h-full"
            />
          </div>
        </div>
      </form>

      <ShareModal
        open={shareOpen}
        onOpenChange={setShareOpen}
        onConfirm={handleShareConfirm}
        isSubmitting={shareDoc.isPending}
      />

      <CompareModal
        open={compareOpen}
        onOpenChange={setCompareOpen}
        versions={versions}
        defaultLeftId={versions[1]?.id}
        defaultRightId={versions[0]?.id}
      />

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Xoá chứng từ này?"
        description="Chứng từ sẽ bị xoá khỏi danh mục. Hành động này có thể xem lại qua nhật ký hệ thống."
        confirmLabel="Xoá"
        destructive
        onConfirm={handleDelete}
        isLoading={deleteDocs.isPending}
      />

      <ConfirmDialog
        open={cancelConfirmOpen}
        onOpenChange={setCancelConfirmOpen}
        title="Bạn có thay đổi chưa lưu"
        description="Huỷ bỏ sẽ mất toàn bộ thay đổi chưa lưu. Bạn có chắc muốn tiếp tục?"
        confirmLabel="Huỷ thay đổi"
        destructive
        onConfirm={() => {
          setCancelConfirmOpen(false);
          revertAndExit();
        }}
      />

      <ConfirmDialog
        open={routeLeaveConfirmOpen}
        onOpenChange={(open) => {
          setRouteLeaveConfirmOpen(open);
          if (!open) setPendingNavigation(null);
        }}
        title="Rời màn hình khi chưa lưu?"
        description="Bạn có thay đổi chưa lưu. Rời màn hình sẽ mất các thay đổi này."
        confirmLabel="Rời màn hình"
        destructive
        onConfirm={() => {
          const next = pendingNavigation;
          setRouteLeaveConfirmOpen(false);
          setPendingNavigation(null);
          if (next) navigate(next);
        }}
      />

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </FormProvider>
  );
}
