import { z } from "zod";

/** Quy tắc validate — Spec_04 mục 6 */
export const voyageInitSchema = z
  .object({
    voyage_code: z.string().min(1, "Vui lòng nhập ký hiệu chuyến"),
    voyage_symbol: z.string().optional().default(""),
    contract_code: z.string().optional().default(""),
    contract_date: z.string().optional().default(""),
    vessel_id: z.string().min(1, "Vui lòng chọn tàu"),
    operation_type: z.enum(["voyage", "time_charter", "bareboat"], {
      errorMap: () => ({ message: "Vui lòng chọn phương thức khai thác" }),
    }),
    operation_code: z.string().optional().default(""),
    operator_user_id: z.string().optional().default(""),
    department_lookup_value_id: z.string().optional().default(""),
    start_date: z.string().optional().default(""),
    end_date: z.string().optional().default(""),
    description: z.string().optional().default(""),
  })
  .refine((data) => !data.end_date || !data.start_date || data.end_date >= data.start_date, {
    message: "Ngày kết thúc phải sau ngày bắt đầu",
    path: ["end_date"],
  });

export type VoyageInitFormValues = z.infer<typeof voyageInitSchema>;

export const emptyVoyageInitValues: VoyageInitFormValues = {
  voyage_code: "",
  voyage_symbol: "",
  contract_code: "",
  contract_date: "",
  vessel_id: "",
  operation_type: "voyage",
  operation_code: "",
  operator_user_id: "",
  department_lookup_value_id: "",
  start_date: "",
  end_date: "",
  description: "",
};

export const OPERATION_TYPE_LABEL: Record<VoyageInitFormValues["operation_type"], string> = {
  voyage: "Chuyến (Voyage)",
  time_charter: "Cho thuê định hạn (Time charter)",
  bareboat: "Cho thuê tàu trần (Bareboat)",
};
