import { useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import {
  ALLOWED_VERSION_MIME_TYPES,
  MAX_VERSION_FILE_SIZE_BYTES,
  computeSha256,
} from "@/lib/utils";
import type {
  AppUserRow,
  ClaimRow,
  DocumentGroupRow,
  DocumentRow,
  DocumentTypeRow,
  DocumentVersionRow,
  ExtractFieldRow,
  ExtractFieldTemplateRow,
} from "@/types/database";

const CLAIM_GROUP_NAME = "Khiếu nại";
const VERSION_BUCKET = "document-versions";

export function documentDetailQueryKey(documentId: string | undefined) {
  return ["document-detail", documentId] as const;
}

export async function resolveVersionFileUrl(version: DocumentVersionRow | null | undefined) {
  if (!version) return null;
  if (version.storage_provider === "google_drive" && version.external_web_view_link) {
    return version.external_web_view_link;
  }
  if (version.storage_key) {
    const { data, error } = await supabase.storage
      .from(VERSION_BUCKET)
      .createSignedUrl(version.storage_key, 60 * 10);
    if (error) throw error;
    return data.signedUrl;
  }
  return null;
}

export interface ExtractFieldSlot {
  /** id thật nếu đã có dòng docs.extract_field, undefined nếu chỉ là ô trống theo template */
  id?: string;
  template_id: string | null;
  custom_label: string | null;
  label: string;
  value: string;
  is_required: boolean;
  data_type: ExtractFieldTemplateRow["data_type"] | "text";
  display_order: number;
  /** true nếu field tự do (không thuộc template) do người dùng bấm "Thêm đầu mục" */
  isCustom: boolean;
}

/** Tải toàn bộ dữ liệu cần cho Screen 2: document + type/group + versions + extract fields + claim */
export function useDocumentDetail(documentId: string | undefined) {
  const query = useQuery({
    queryKey: documentDetailQueryKey(documentId),
    queryFn: async () => {
      if (!documentId) throw new Error("Thiếu documentId");

      const { data: doc, error: docErr } = await supabase
        .schema("docs")
        .from("document")
        .select("*")
        .eq("id", documentId)
        .is("deleted_at", null)
        .single();
      if (docErr) throw docErr;
      const document = doc as DocumentRow;

      const [typeRes, versionsRes, extractRes, templateRes] = await Promise.all([
        supabase
          .schema("catalog")
          .from("document_type")
          .select("*, group:document_group(*)")
          .eq("id", document.document_type_id)
          .single(),
        supabase
          .schema("docs")
          .from("document_version")
          .select("*")
          .eq("document_id", documentId)
          .is("deleted_at", null)
          .order("version_no", { ascending: false }),
        supabase.schema("docs").from("extract_field").select("*").eq("document_id", documentId),
        supabase
          .schema("catalog")
          .from("extract_field_template")
          .select("*")
          .eq("document_type_id", document.document_type_id)
          .order("display_order", { ascending: true }),
      ]);
      if (typeRes.error) throw typeRes.error;
      if (versionsRes.error) throw versionsRes.error;
      if (extractRes.error) throw extractRes.error;
      if (templateRes.error) throw templateRes.error;

      const documentType = typeRes.data as DocumentTypeRow & { group: DocumentGroupRow };
      const versions = (versionsRes.data ?? []) as DocumentVersionRow[];
      const extractFields = (extractRes.data ?? []) as ExtractFieldRow[];
      const templates = (templateRes.data ?? []) as ExtractFieldTemplateRow[];

      const isClaimGroup = documentType.group?.name === CLAIM_GROUP_NAME;

      const userIds = Array.from(
        new Set([
          ...versions.map((v) => v.uploaded_by).filter(Boolean),
          document.created_by,
          document.updated_by,
        ].filter(Boolean) as string[])
      );

      const [usersRes, claimRes] = await Promise.all([
        userIds.length
          ? supabase.schema("security").from("app_user").select("id, full_name, username, email, status").in("id", userIds)
          : Promise.resolve({ data: [] as AppUserRow[], error: null }),
        isClaimGroup
          ? supabase.schema("docs").from("claim").select("*").eq("document_id", documentId).is("deleted_at", null).maybeSingle()
          : Promise.resolve({ data: null as ClaimRow | null, error: null }),
      ]);
      if (usersRes.error) throw usersRes.error;
      if (claimRes.error) throw claimRes.error;

      const users = (usersRes.data ?? []) as AppUserRow[];
      const userMap = new Map(users.map((u) => [u.id, u]));
      for (const v of versions) {
        if (v.uploaded_by) v.uploaded_by_user = userMap.get(v.uploaded_by);
      }

      return {
        document,
        documentType,
        isClaimGroup,
        versions,
        extractFields,
        templates,
        claim: (claimRes.data ?? null) as ClaimRow | null,
        users,
        createdByUser: document.created_by ? userMap.get(document.created_by) : undefined,
        updatedByUser: document.updated_by ? userMap.get(document.updated_by) : undefined,
      };
    },
    enabled: !!documentId,
  });

  /** Ghép template + extract_field thật thành danh sách slot hiển thị ở tab Trích yếu */
  const extractFieldSlots = useMemo<ExtractFieldSlot[]>(() => {
    if (!query.data) return [];
    const { templates, extractFields } = query.data;
    const byTemplate = new Map(extractFields.filter((f) => f.template_id).map((f) => [f.template_id, f]));
    const templateSlots: ExtractFieldSlot[] = templates.map((t) => {
      const existing = byTemplate.get(t.id);
      return {
        id: existing?.id,
        template_id: t.id,
        custom_label: null,
        label: t.label,
        value: existing?.value ?? "",
        is_required: t.is_required,
        data_type: t.data_type,
        display_order: t.display_order,
        isCustom: false,
      };
    });
    const customSlots: ExtractFieldSlot[] = extractFields
      .filter((f) => !f.template_id)
      .map((f) => ({
        id: f.id,
        template_id: null,
        custom_label: f.custom_label,
        label: f.custom_label ?? "(Chưa đặt tên)",
        value: f.value ?? "",
        is_required: false,
        data_type: "text",
        display_order: f.display_order,
        isCustom: true,
      }));
    return [...templateSlots, ...customSlots].sort((a, b) => a.display_order - b.display_order);
  }, [query.data]);

  return { ...query, extractFieldSlots };
}

/** PATCH docs.document — field đã sửa ở mode Chỉnh sửa (KHÔNG bao gồm document_type_id, xem mục 6) */
export function useUpdateDocument(documentId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (patch: {
      mandatory?: boolean;
      copies_required?: number;
      occurred_at?: string | null;
      expires_at?: string | null;
      updated_by?: string;
    }) => {
      if (!documentId) throw new Error("Thiếu documentId");
      const { data, error } = await supabase
        .schema("docs")
        .from("document")
        .update(patch)
        .eq("id", documentId)
        .select()
        .single();
      if (error) throw error;
      return data as DocumentRow;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: documentDetailQueryKey(documentId) }),
  });
}

/** Lưu toàn bộ slot trích yếu đã sửa (upsert theo id nếu có, insert nếu chưa có) */
export function useSaveExtractFields(documentId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (slots: ExtractFieldSlot[]) => {
      if (!documentId) throw new Error("Thiếu documentId");
      for (const slot of slots) {
        if (slot.id) {
          const { error } = await supabase
            .schema("docs")
            .from("extract_field")
            .update({ value: slot.value, custom_label: slot.custom_label })
            .eq("id", slot.id);
          if (error) throw error;
        } else if (slot.value.trim() !== "" || slot.custom_label) {
          const { error } = await supabase
            .schema("docs")
            .from("extract_field")
            .insert({
              document_id: documentId,
              template_id: slot.template_id,
              custom_label: slot.custom_label,
              value: slot.value,
              display_order: slot.display_order,
            });
          if (error) throw error;
        }
      }
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: documentDetailQueryKey(documentId) }),
  });
}

export interface UploadVersionResult {
  version: DocumentVersionRow;
}

/** Upload version mới — validate định dạng/dung lượng, chặn trùng checksum, storage_provider='supabase_storage' */
export function useCreateVersion(documentId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (params: {
      file: File;
      existingVersions: DocumentVersionRow[];
      uploadedBy: string | null;
    }): Promise<UploadVersionResult> => {
      if (!documentId) throw new Error("Thiếu documentId");
      const { file, existingVersions, uploadedBy } = params;

      if (!ALLOWED_VERSION_MIME_TYPES.includes(file.type)) {
        throw new Error("Định dạng không hỗ trợ — chỉ nhận PDF/JPG/PNG/TIFF");
      }
      if (file.size > MAX_VERSION_FILE_SIZE_BYTES) {
        throw new Error("Tệp vượt quá 50MB");
      }

      const checksum = await computeSha256(file);
      const dup = existingVersions.find((v) => v.checksum_sha256 === checksum && !v.deleted_at);
      if (dup) {
        throw new Error(`File này đã tồn tại, trùng với phiên bản v${dup.version_no}`);
      }

      const currentVersion = existingVersions.find((v) => v.is_current);
      const nextVersionNo = existingVersions.reduce((max, v) => Math.max(max, v.version_no), 0) + 1;

      // Ghi chú: cần transaction/RPC thật để atomic tuyệt đối — ở đây làm tuần tự
      // (unset is_current cũ TRƯỚC khi insert version mới) để không vi phạm
      // unique index uk_document_version_current (document_id) WHERE is_current.
      if (currentVersion) {
        const { error: unsetErr } = await supabase
          .schema("docs")
          .from("document_version")
          .update({ is_current: false })
          .eq("id", currentVersion.id);
        if (unsetErr) throw unsetErr;
      }

      const storagePath = `${documentId}/v${nextVersionNo}-${Date.now()}-${file.name}`;
      const { error: uploadErr } = await supabase.storage
        .from(VERSION_BUCKET)
        .upload(storagePath, file, { contentType: file.type, upsert: false });
      if (uploadErr) {
        // rollback: khôi phục is_current cũ nếu upload thất bại
        if (currentVersion) {
          await supabase
            .schema("docs")
            .from("document_version")
            .update({ is_current: true })
            .eq("id", currentVersion.id);
        }
        throw uploadErr;
      }

      const { data: inserted, error: insertErr } = await supabase
        .schema("docs")
        .from("document_version")
        .insert({
          document_id: documentId,
          version_no: nextVersionNo,
          file_name: file.name,
          file_size_bytes: file.size,
          mime_type: file.type,
          storage_provider: "supabase_storage",
          storage_key: storagePath,
          checksum_sha256: checksum,
          uploaded_by: uploadedBy,
          is_current: true,
          ocr_status: "pending",
        })
        .select()
        .single();
      if (insertErr) {
        await supabase.storage.from(VERSION_BUCKET).remove([storagePath]);
        if (currentVersion) {
          await supabase
            .schema("docs")
            .from("document_version")
            .update({ is_current: true })
            .eq("id", currentVersion.id);
        }
        if ((insertErr as { code?: string }).code === "23505") {
          throw new Error("File này đã tồn tại, trùng với 1 phiên bản khác (checksum trùng)");
        }
        throw insertErr;
      }

      return { version: inserted as DocumentVersionRow };
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: documentDetailQueryKey(documentId) }),
  });
}

/** Lấy public/signed URL để xem file 1 version — tạm thời dùng public URL của Supabase Storage
 * (thay bằng GET /api/documents/:id/versions/:versionId/download proxy backend sau — Spec_02 mục 2.2) */
export function useVersionFileUrl(version: DocumentVersionRow | null | undefined) {
  return useQuery({
    queryKey: ["version-file-url", version?.id, version?.storage_key],
    queryFn: () => resolveVersionFileUrl(version),
    enabled: !!version,
  });
}

/** Upsert docs.claim theo document_id (fieldgroup Thông tin khiếu nại) */
export function useUpsertClaim(documentId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (patch: Partial<ClaimRow>) => {
      if (!documentId) throw new Error("Thiếu documentId");
      const { data, error } = await supabase
        .schema("docs")
        .from("claim")
        .upsert({ document_id: documentId, ...patch }, { onConflict: "document_id" })
        .select()
        .single();
      if (error) throw error;
      return data as ClaimRow;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: documentDetailQueryKey(documentId) }),
  });
}

/** Chia sẻ nội bộ — insert notify.notification type='todo' cho user được chọn (Spec_02 mục 5 #19) */
export function useShareDocument() {
  return useMutation({
    mutationFn: async (params: { userId: string; documentId: string; documentTypeName: string }) => {
      const { error } = await supabase.schema("notify").from("notification").insert({
        user_id: params.userId,
        type: "todo",
        title: `Chứng từ được chia sẻ: ${params.documentTypeName}`,
        description: "Một đồng nghiệp đã chia sẻ chứng từ này với bạn.",
        related_object_type: "document",
        related_object_id: params.documentId,
      });
      if (error) throw error;
    },
  });
}
