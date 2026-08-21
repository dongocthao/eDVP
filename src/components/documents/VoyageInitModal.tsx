import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogBody,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { Toast, type ToastState } from "@/components/shared/Toast";
import { useVessels } from "@/hooks/useVessels";
import { useActiveAppUsers } from "@/hooks/useActiveAppUsers";
import { useLookupValues } from "@/hooks/useLookupValues";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { useModulePermission } from "@/hooks/usePermission";
import { DuplicateVoyageCodeError, useCreateVoyage } from "@/hooks/useVoyageInit";
import { supabase } from "@/lib/supabase";
import {
  OPERATION_TYPE_LABEL,
  emptyVoyageInitValues,
  voyageInitSchema,
  type VoyageInitFormValues,
} from "@/components/documents/voyageInitSchema";

export interface VoyageInitModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const LABEL_CLASS = "flex items-center text-md font-medium text-text-main";

/**
 * Modal "Khởi tạo chuyến đi" — không có route riêng (Spec_04 mục 0). Lưới 4 cột
 * `126px 1fr 96px 1fr` giống mockup gốc (Spec_04 mục 8).
 */
export function VoyageInitModal({ open, onOpenChange }: VoyageInitModalProps) {
  const navigate = useNavigate();
  const { data: vessels = [] } = useVessels();
  const { data: operators = [] } = useActiveAppUsers();
  const { data: departments = [] } = useLookupValues("department");
  const { data: currentUser } = useCurrentUser();
  const { data: canCreateVoyage = false } = useModulePermission("create");
  const createVoyage = useCreateVoyage();

  const {
    register,
    watch,
    setValue,
    getValues,
    reset,
    setError,
    clearErrors,
    formState: { errors, isDirty },
  } = useForm<VoyageInitFormValues>({ defaultValues: emptyVoyageInitValues });

  const [exitConfirmOpen, setExitConfirmOpen] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);

  const vesselId = watch("vessel_id");
  const selectedVessel = vessels.find((v) => v.id === vesselId);

  const handleVesselChange = (id: string) => {
    setValue("vessel_id", id, { shouldDirty: true });
    clearErrors("voyage_code");
  };

  const requestClose = () => {
    if (isDirty) setExitConfirmOpen(true);
    else onOpenChange(false);
  };

  const handleHuy = () => {
    reset(emptyVoyageInitValues);
    clearErrors();
  };

  const validateUniqueVoyageCode = async () => {
    const voyageCode = getValues("voyage_code").trim();
    const selectedVesselId = getValues("vessel_id");
    if (!voyageCode || !selectedVesselId) return true;

    const { data, error } = await supabase
      .schema("core")
      .from("voyage")
      .select("id")
      .eq("vessel_id", selectedVesselId)
      .eq("voyage_code", voyageCode)
      .is("deleted_at", null)
      .maybeSingle();

    if (error) return true;
    if (data) {
      setError("voyage_code", { message: "Ký hiệu chuyến đã tồn tại cho tàu này" });
      return false;
    }
    clearErrors("voyage_code");
    return true;
  };

  const handleSave = async () => {
    if (!canCreateVoyage) {
      setToast({ message: "Bạn không có quyền khởi tạo chuyến đi" });
      return;
    }
    clearErrors();
    const raw = getValues();
    const parsed = voyageInitSchema.safeParse(raw);
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        setError(issue.path[0] as keyof VoyageInitFormValues, { message: issue.message });
      }
      return;
    }
    const isUnique = await validateUniqueVoyageCode();
    if (!isUnique) return;
    try {
      const created = await createVoyage.mutateAsync({
        values: parsed.data,
        createdBy: currentUser?.id ?? null,
      });
      reset(emptyVoyageInitValues);
      onOpenChange(false);
      setToast({ message: `Đã khởi tạo chuyến ${created.voyage_code}` });
      navigate(`/voyages/${created.id}/documents`);
    } catch (err) {
      if (err instanceof DuplicateVoyageCodeError) {
        setError("voyage_code", { message: err.message });
      } else {
        setToast({ message: err instanceof Error ? err.message : "Khởi tạo chuyến thất bại" });
      }
    }
  };

  return (
    <>
      <Dialog
        open={open}
        onOpenChange={(v) => {
          if (!v) requestClose();
        }}
      >
        <DialogContent widthClassName="max-w-modal-lg">
          <DialogHeader>
            <DialogTitle>Khởi tạo chuyến đi</DialogTitle>
          </DialogHeader>

          <DialogBody>
            <div
              className="grid items-start gap-x-3 gap-y-3"
              style={{ gridTemplateColumns: "126px 1fr 96px 1fr" }}
            >
              {/* Hàng 1: Mã số chuyến (readonly) / Ký hiệu chuyến */}
              <label className={LABEL_CLASS}>Mã số chuyến</label>
              <div className="flex h-8 items-center rounded-md border border-dashed border-border-base bg-bg-strip px-2.5 text-md text-text-sub">
                Tự sinh khi lưu
              </div>
              <label className={LABEL_CLASS}>
                Ký hiệu chuyến <span className="text-danger">*</span>
              </label>
              <div>
                <Input
                  placeholder="vd VTCO09-0526"
                  {...register("voyage_code")}
                  onBlur={() => {
                    void validateUniqueVoyageCode();
                  }}
                />
                {errors.voyage_code && (
                  <p className="mt-1 text-sm text-danger">{errors.voyage_code.message}</p>
                )}
              </div>

              {/* Hàng 2: Mã hợp đồng / Ngày hợp đồng */}
              <label className={LABEL_CLASS}>Mã hợp đồng</label>
              <Input {...register("contract_code")} />
              <label className={LABEL_CLASS}>Ngày hợp đồng</label>
              <Input type="date" {...register("contract_date")} />

              {/* Hàng 3: Tên tàu / Mã hiệu (readonly tự điền) */}
              <label className={LABEL_CLASS}>
                Tên tàu <span className="text-danger">*</span>
              </label>
              <div>
                <Select value={vesselId} onValueChange={handleVesselChange}>
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="— Chọn tàu —" />
                  </SelectTrigger>
                  <SelectContent>
                    {vessels.map((v) => (
                      <SelectItem key={v.id} value={v.id}>
                        {v.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {errors.vessel_id && (
                  <p className="mt-1 text-sm text-danger">{errors.vessel_id.message}</p>
                )}
              </div>
              <label className={LABEL_CLASS}>Mã hiệu</label>
              <div className="flex h-8 items-center rounded-md border border-transparent bg-bg-strip px-2.5 text-md text-text-sub">
                {selectedVessel?.code ?? "—"}
              </div>

              {/* Hàng 4: Phương thức khai thác (bắt buộc) / Mã khai thác */}
              <label className={LABEL_CLASS}>
                Phương thức khai thác <span className="text-danger">*</span>
              </label>
              <div>
                <Select
                  value={watch("operation_type")}
                  onValueChange={(v) =>
                    setValue("operation_type", v as VoyageInitFormValues["operation_type"], {
                      shouldDirty: true,
                    })
                  }
                >
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(Object.keys(OPERATION_TYPE_LABEL) as (keyof typeof OPERATION_TYPE_LABEL)[]).map(
                      (k) => (
                        <SelectItem key={k} value={k}>
                          {OPERATION_TYPE_LABEL[k]}
                        </SelectItem>
                      )
                    )}
                  </SelectContent>
                </Select>
                {errors.operation_type && (
                  <p className="mt-1 text-sm text-danger">{errors.operation_type.message}</p>
                )}
                <p className="mt-1 text-sm text-text-sub">
                  1 tàu có thể đổi phương thức khai thác giữa các chuyến khác nhau.
                </p>
              </div>
              <label className={LABEL_CLASS}>Mã khai thác</label>
              <Input {...register("operation_code")} />

              {/* Hàng 5: Ngày bắt đầu / Ngày kết thúc */}
              <label className={LABEL_CLASS}>Ngày bắt đầu</label>
              <Input type="date" {...register("start_date")} />
              <label className={LABEL_CLASS}>Ngày kết thúc</label>
              <div>
                <Input type="date" {...register("end_date")} />
                {errors.end_date && (
                  <p className="mt-1 text-sm text-danger">{errors.end_date.message}</p>
                )}
              </div>

              {/* Hàng 6: Nhân viên khai thác / Bộ phận khai thác */}
              <label className={LABEL_CLASS}>Nhân viên khai thác</label>
              <Select
                value={watch("operator_user_id")}
                onValueChange={(v) => setValue("operator_user_id", v, { shouldDirty: true })}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="— Chọn —" />
                </SelectTrigger>
                <SelectContent>
                  {operators.map((u) => (
                    <SelectItem key={u.id} value={u.id}>
                      {u.full_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <label className={LABEL_CLASS}>Bộ phận khai thác</label>
              <Select
                value={watch("department_lookup_value_id")}
                onValueChange={(v) =>
                  setValue("department_lookup_value_id", v, { shouldDirty: true })
                }
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="— Chọn —" />
                </SelectTrigger>
                <SelectContent>
                  {departments.map((d) => (
                    <SelectItem key={d.id} value={d.id}>
                      {d.value}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              {/* Hàng 7: Mô tả chuyến — chiếm toàn bộ 4 cột */}
              <label className={LABEL_CLASS}>Mô tả chuyến</label>
              <textarea
                {...register("description")}
                rows={3}
                className="col-span-3 rounded-md border border-border-base bg-white px-2.5 py-1.5 text-md text-text-main focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ocean-600"
              />
            </div>
          </DialogBody>

          <DialogFooter>
            <Button variant="secondary" onClick={handleHuy}>
              Huỷ
            </Button>
            <Button variant="secondary" onClick={requestClose}>
              Thoát
            </Button>
            <Button
              variant="primary"
              onClick={handleSave}
              disabled={createVoyage.isPending || !canCreateVoyage}
            >
              {createVoyage.isPending ? "Đang lưu…" : canCreateVoyage ? "Lưu" : "Không có quyền tạo"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={exitConfirmOpen}
        onOpenChange={setExitConfirmOpen}
        title="Thoát mà không lưu?"
        description="Bạn đã nhập một số thông tin. Thoát bây giờ sẽ không lưu lại gì."
        confirmLabel="Thoát"
        destructive
        onConfirm={() => {
          setExitConfirmOpen(false);
          onOpenChange(false);
        }}
      />

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </>
  );
}
