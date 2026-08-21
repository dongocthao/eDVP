import { supabase } from '@/lib/supabase';

export class RelatedObjectNotFoundError extends Error {
  constructor() {
    super('Nội dung này không còn tồn tại.');
    this.name = 'RelatedObjectNotFoundError';
  }
}

/**
 * [Spec_09 §2.2, §7] Điều hướng theo related_object_type/related_object_id.
 * 'approval' -> /approvals ; 'voyage' -> /voyages/:id/documents ;
 * 'document' -> cần tra voyage_id trước vì route đích cần voyageId.
 * Nếu object đã bị xoá mềm/không còn tồn tại -> ném RelatedObjectNotFoundError
 * thay vì điều hướng sai, để UI hiện thông báo lỗi rõ ràng thay vì crash.
 */
export async function resolveNotificationRoute(
  relatedObjectType: string | null,
  relatedObjectId: string | null
): Promise<string> {
  if (!relatedObjectType || !relatedObjectId) {
    throw new RelatedObjectNotFoundError();
  }

  switch (relatedObjectType) {
    case 'approval':
    case 'approval_request':
      return '/approvals';

    case 'voyage':
      return `/voyages/${relatedObjectId}/documents`;

    case 'document': {
      const { data, error } = await supabase
        .schema('docs')
        .from('document')
        .select('voyage_id')
        .eq('id', relatedObjectId)
        .is('deleted_at', null)
        .maybeSingle();
      if (error) throw error;
      if (!data) throw new RelatedObjectNotFoundError();
      return `/voyages/${data.voyage_id}/documents`;
    }

    default:
      throw new RelatedObjectNotFoundError();
  }
}
