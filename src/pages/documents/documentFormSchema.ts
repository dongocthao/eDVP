import { z } from "zod";

/** Quy tắc validate theo field — Spec_02 mục 6 */
export const documentFormSchema = z
  .object({
    document_type_id: z.string().min(1, "Vui lòng chọn loại chứng từ"),
    mandatory: z.boolean(),
    copies_required: z.coerce.number().int().positive("Số bản phải lớn hơn 0"),
    occurred_at: z.string().optional().default(""),
    expires_at: z.string().optional().default(""),
  })
  .refine((data) => !data.mandatory || !!data.occurred_at, {
    message: "Vui lòng nhập ngày phát sinh",
    path: ["occurred_at"],
  })
  .refine(
    (data) => !data.expires_at || !data.occurred_at || data.expires_at >= data.occurred_at,
    { message: "Ngày hết hạn phải sau ngày phát sinh", path: ["expires_at"] }
  );

export type DocumentFormValues = z.infer<typeof documentFormSchema>;

export const emptyDocumentFormValues: DocumentFormValues = {
  document_type_id: "",
  mandatory: false,
  copies_required: 1,
  occurred_at: "",
  expires_at: "",
};
