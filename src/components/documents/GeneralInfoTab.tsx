import { useFormContext } from "react-hook-form";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { FormField, ReadonlyValue } from "@/components/shared/FormField";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import { formatDateTime } from "@/lib/utils";
import type { DetailMode } from "@/components/documents/DetailRibbon";
import type { AppUserRow, DocumentGroupRow, DocumentStatus, DocumentTypeRow } from "@/types/database";
import type { DocumentFormValues } from "@/pages/documents/documentFormSchema";

export interface GeneralInfoTabProps {
  mode: DetailMode;
  status: DocumentStatus;
  documentType: (DocumentTypeRow & { group: DocumentGroupRow }) | undefined;
  allDocumentTypes: (DocumentTypeRow & { group: DocumentGroupRow })[];
  vesselName?: string;
  voyageCode?: string;
  createdAt?: string;
  createdByUser?: AppUserRow;
  updatedAt?: string;
  updatedByUser?: AppUserRow;
}

/**
 * Tab "Thông tin chung". ⚠️ Field "Tên chứng từ" LUÔN readonly, kể cả khi Chỉnh sửa —
 * đổi loại chứng từ chỉ được phép ở mode "Thêm mới" (chọn document_type_id cho document mới),
 * KHÔNG cho sửa tên trực tiếp trên document đã tồn tại (Spec_02 mục 6, [ĐÃ CHỐT] phương án a).
 */
export function GeneralInfoTab({
  mode,
  status,
  documentType,
  allDocumentTypes,
  vesselName,
  voyageCode,
  createdAt,
  createdByUser,
  updatedAt,
  updatedByUser,
}: GeneralInfoTabProps) {
  const {
    register,
    watch,
    setValue,
    formState: { errors },
  } = useFormContext<DocumentFormValues>();

  const isAdding = mode === "adding";
  const isEditable = mode === "editing" || mode === "adding";
  const mandatory = watch("mandatory");

  return (
    <div className="flex flex-col gap-5">
      <section>
        <h4 className="mb-2 text-md font-semibold text-text-sub">Phân loại</h4>
        <div className="grid grid-cols-2 gap-3">
          <FormField label="Tên chứng từ" mode="view" className="col-span-2">
            {isAdding ? (
              <Select
                value={watch("document_type_id")}
                onValueChange={(v) => setValue("document_type_id", v, { shouldDirty: true })}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="— Chọn loại chứng từ —" />
                </SelectTrigger>
                <SelectContent>
                  {allDocumentTypes.map((t) => (
                    <SelectItem key={t.id} value={t.id}>
                      {t.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : (
              <ReadonlyValue>{documentType?.name}</ReadonlyValue>
            )}
            {errors.document_type_id && (
              <span className="text-sm text-danger">{errors.document_type_id.message}</span>
            )}
            {!isAdding && (
              <span className="text-sm text-text-sub">
                Readonly vĩnh viễn — muốn đổi loại chứng từ, tạo document mới.
              </span>
            )}
          </FormField>

          <FormField label="Nhóm chứng từ" mode="view">
            <ReadonlyValue>{documentType?.group?.name}</ReadonlyValue>
          </FormField>
          <FormField label="Trạng thái" mode="view">
            <div className="flex h-8 items-center">
              <StatusBadge status={status} />
            </div>
          </FormField>
          <FormField label="Tàu" mode="view">
            <ReadonlyValue>{vesselName}</ReadonlyValue>
          </FormField>
          <FormField label="Chuyến" mode="view">
            <ReadonlyValue>{voyageCode}</ReadonlyValue>
          </FormField>
        </div>
      </section>

      <section>
        <h4 className="mb-2 text-md font-semibold text-text-sub">Thuộc tính</h4>
        <div className="grid grid-cols-2 gap-3">
          <FormField label="Bắt buộc" mode={isEditable ? "edit" : "view"}>
            {isEditable ? (
              <Select
                value={mandatory ? "yes" : "no"}
                onValueChange={(v) => setValue("mandatory", v === "yes", { shouldDirty: true })}
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="yes">Bắt buộc</SelectItem>
                  <SelectItem value="no">Không bắt buộc</SelectItem>
                </SelectContent>
              </Select>
            ) : (
              <ReadonlyValue>{mandatory ? "Bắt buộc" : "Không bắt buộc"}</ReadonlyValue>
            )}
          </FormField>

          <FormField
            label="Số bản"
            mode={isEditable ? "edit" : "view"}
            error={errors.copies_required?.message}
          >
            {isEditable ? (
              <Input type="number" min={1} {...register("copies_required")} />
            ) : (
              <ReadonlyValue>{watch("copies_required")}</ReadonlyValue>
            )}
          </FormField>

          <FormField
            label="Ngày phát sinh"
            required={mandatory}
            mode={isEditable ? "edit" : "view"}
            error={errors.occurred_at?.message}
          >
            {isEditable ? (
              <Input type="date" {...register("occurred_at")} />
            ) : (
              <ReadonlyValue>{watch("occurred_at") || "—"}</ReadonlyValue>
            )}
          </FormField>

          <FormField
            label="Ngày hết hạn"
            mode={isEditable ? "edit" : "view"}
            error={errors.expires_at?.message}
          >
            {isEditable ? (
              <Input type="date" {...register("expires_at")} />
            ) : (
              <ReadonlyValue>{watch("expires_at") || "—"}</ReadonlyValue>
            )}
          </FormField>
        </div>
      </section>

      {!isAdding && (
        <section>
          <h4 className="mb-2 text-md font-semibold text-text-sub">Nhật ký</h4>
          <div className="grid grid-cols-2 gap-3 text-md text-text-sub">
            <div>
              Tạo lúc: <span className="text-text-main">{formatDateTime(createdAt)}</span>
            </div>
            <div>
              Người tạo: <span className="text-text-main">{createdByUser?.full_name ?? "—"}</span>
            </div>
            <div>
              Cập nhật lúc: <span className="text-text-main">{formatDateTime(updatedAt)}</span>
            </div>
            <div>
              Người cập nhật: <span className="text-text-main">{updatedByUser?.full_name ?? "—"}</span>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
