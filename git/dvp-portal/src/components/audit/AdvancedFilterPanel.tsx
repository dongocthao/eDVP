import { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogBody,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';

// [Giả định] object_type là cột VARCHAR(50) tự do, schema không liệt kê danh
// sách cố định — đây là các entity được audit trong hệ thống theo kiến trúc
// hiện có; cần Thảo xác nhận/bổ sung khi có dữ liệu audit log thật.
const OBJECT_TYPE_OPTIONS: { value: string; label: string }[] = [
  { value: 'voyage', label: 'Chuyến đi' },
  { value: 'document', label: 'Chứng từ' },
  { value: 'document_version', label: 'Phiên bản tệp' },
  { value: 'approval_request', label: 'Yêu cầu duyệt' },
  { value: 'app_user', label: 'Người dùng' },
  { value: 'permission', label: 'Phân quyền' },
  { value: 'lookup_value', label: 'Danh mục lookup' },
  { value: 'vessel', label: 'Tàu' },
];

export interface AdvancedFilters {
  objectTypes: string[] | null;
  securityFlaggedOnly: boolean;
  ipAddress: string | null;
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  value: AdvancedFilters;
  onApply: (value: AdvancedFilters) => void;
}

export function AdvancedFilterPanel({ open, onOpenChange, value, onApply }: Props) {
  const [objectTypes, setObjectTypes] = useState<Set<string>>(new Set(value.objectTypes ?? []));
  const [securityFlaggedOnly, setSecurityFlaggedOnly] = useState(value.securityFlaggedOnly);
  const [ipAddress, setIpAddress] = useState(value.ipAddress ?? '');

  function toggleObjectType(v: string) {
    setObjectTypes((prev) => {
      const next = new Set(prev);
      if (next.has(v)) next.delete(v);
      else next.add(v);
      return next;
    });
  }

  function handleApply() {
    onApply({
      objectTypes: objectTypes.size > 0 ? Array.from(objectTypes) : null,
      securityFlaggedOnly,
      ipAddress: ipAddress.trim() || null,
    });
    onOpenChange(false);
  }

  function handleReset() {
    setObjectTypes(new Set());
    setSecurityFlaggedOnly(false);
    setIpAddress('');
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent widthClass="max-w-modalSm">
        <DialogHeader>
          <DialogTitle>Lọc nâng cao</DialogTitle>
        </DialogHeader>
        <DialogBody className="flex flex-col gap-5">
          <div>
            <p className="mb-2 text-md font-medium text-text-sub">Loại đối tượng</p>
            <div className="grid grid-cols-2 gap-2">
              {OBJECT_TYPE_OPTIONS.map((opt) => (
                <label key={opt.value} className="flex items-center gap-2 text-md text-text-main">
                  <Checkbox
                    checked={objectTypes.has(opt.value)}
                    onCheckedChange={() => toggleObjectType(opt.value)}
                  />
                  {opt.label}
                </label>
              ))}
            </div>
          </div>

          <label className="flex items-center gap-2 text-md text-text-main">
            <Checkbox
              checked={securityFlaggedOnly}
              onCheckedChange={(v) => setSecurityFlaggedOnly(v === true)}
            />
            Chỉ hiện cảnh báo bảo mật
          </label>

          <div>
            <label className="mb-1.5 block text-md font-medium text-text-sub">Địa chỉ IP</label>
            <input
              type="text"
              value={ipAddress}
              onChange={(e) => setIpAddress(e.target.value)}
              placeholder="vd: 192.168.1.10"
              className="w-full rounded-md border border-border-base bg-bg-panel px-3 py-2 text-md text-text-main outline-none focus:ring-2 focus:ring-ocean-500"
            />
          </div>
        </DialogBody>
        <DialogFooter>
          <Button variant="ghost" onClick={handleReset}>
            Xoá bộ lọc nâng cao
          </Button>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Huỷ
          </Button>
          <Button onClick={handleApply}>Áp dụng</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
