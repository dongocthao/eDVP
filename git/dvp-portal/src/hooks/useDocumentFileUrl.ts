import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import type { ApprovalDetail } from '@/types/database';

type DocVersion = NonNullable<ApprovalDetail['document_version']>;

// [Giả định] Tên bucket Supabase Storage chứa file chứng từ — schema không quy
// định tên bucket cụ thể, cần Thảo xác nhận hoặc đổi lại cho khớp cấu hình thật.
const SUPABASE_STORAGE_BUCKET = 'documents';

/**
 * <DocumentViewer> chỉ nhận {fileUrl, mimeType} — hàm này chịu trách nhiệm quy
 * đổi docs.document_version (đa nguồn lưu trữ) về 1 URL xem được, tuỳ
 * storage_provider (docs.storage_provider enum: supabase_storage/google_drive/s3/other).
 */
export function useDocumentFileUrl(version: DocVersion | null | undefined) {
  return useQuery({
    queryKey: ['document-file-url', version?.id, version?.storage_provider],
    queryFn: async (): Promise<string | null> => {
      if (!version) return null;
      if (version.storage_provider === 'google_drive') {
        return version.external_web_view_link;
      }
      if (version.storage_provider === 'supabase_storage' && version.storage_key) {
        const { data, error } = await supabase.storage
          .from(SUPABASE_STORAGE_BUCKET)
          .createSignedUrl(version.storage_key, 600); // 10 phút, đủ cho 1 phiên xem
        if (error) throw error;
        return data?.signedUrl ?? null;
      }
      // s3/other: chưa có helper URL chuẩn hoá trong phạm vi bản đầu — trả về
      // external_web_view_link nếu có, để không chặn hiển thị hoàn toàn.
      return version.external_web_view_link ?? null;
    },
    enabled: !!version,
  });
}
