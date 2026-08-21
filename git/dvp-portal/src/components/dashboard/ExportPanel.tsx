import { useState, type ReactNode } from 'react';
import { FileSpreadsheet, FileText, Loader2 } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogBody,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { DashboardFilters } from '@/hooks/useDashboardSummary';

type ExportFormat = 'excel' | 'pdf';
type ExportLevel = 'summary' | 'detail';

interface ExportPanelProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  filters: DashboardFilters;
}

/**
 * Panel xuất báo cáo — Spec_05 §2.3: POST /api/dashboard/export-report, hỗ trợ
 * đủ Excel/PDF x KPI tổng hợp/chi tiết từng voyage (4 tổ hợp, đã chốt ở
 * Consolidated C5.3). Dùng chung ý tưởng bố cục <PrintOptionsPanel> của Screen 3
 * (chọn định dạng + mức nội dung) nhưng code độc lập vì Screen 3 thuộc nhóm khác.
 *
 * TODO(backend): endpoint POST /api/dashboard/export-report (hoặc Supabase Edge
 * Function tương đương) chưa triển khai — nút "Xuất báo cáo" hiện ở trạng thái
 * loading giả lập rồi báo lỗi rõ ràng, để không đưa người dùng vào ngõ cụt im lặng.
 */
export function ExportPanel({ open, onOpenChange, filters }: ExportPanelProps) {
  const [format, setFormat] = useState<ExportFormat>('excel');
  const [level, setLevel] = useState<ExportLevel>('summary');
  const [state, setState] = useState<'idle' | 'loading' | 'error'>('idle');

  async function handleExport() {
    setState('loading');
    try {
      // TODO: thay bằng lời gọi thật khi có endpoint, vd:
      // const { data, error } = await supabase.functions.invoke('dashboard-export-report', {
      //   body: { format, level, ...filters },
      // });
      await new Promise((resolve) => setTimeout(resolve, 900));
      throw new Error('not_implemented');
    } catch {
      setState('error');
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent widthClass="max-w-modalSm">
        <DialogHeader>
          <DialogTitle>Xuất báo cáo Dashboard</DialogTitle>
        </DialogHeader>
        <DialogBody className="flex flex-col gap-6">
          <div>
            <p className="mb-2 text-md font-medium text-text-sub">Định dạng</p>
            <div className="grid grid-cols-2 gap-3">
              <OptionCard
                active={format === 'excel'}
                icon={<FileSpreadsheet className="h-5 w-5" />}
                label="Excel (.xlsx)"
                onClick={() => setFormat('excel')}
              />
              <OptionCard
                active={format === 'pdf'}
                icon={<FileText className="h-5 w-5" />}
                label="PDF"
                onClick={() => setFormat('pdf')}
              />
            </div>
          </div>

          <div>
            <p className="mb-2 text-md font-medium text-text-sub">Mức nội dung</p>
            <div className="grid grid-cols-1 gap-2">
              <OptionCard
                active={level === 'summary'}
                label="Chỉ KPI tổng hợp"
                description="5 chỉ số + biểu đồ tổng quan toàn đội tàu"
                onClick={() => setLevel('summary')}
              />
              <OptionCard
                active={level === 'detail'}
                label="Chi tiết từng voyage"
                description="Bao gồm danh sách đầy đủ từng chuyến trong bộ lọc hiện tại"
                onClick={() => setLevel('detail')}
              />
            </div>
          </div>

          {state === 'error' && (
            <p className="rounded-md bg-danger-bg px-3 py-2 text-md text-danger">
              Chức năng xuất báo cáo chưa sẵn sàng ở bản này (API đang được xây dựng).
              Vui lòng thử lại sau.
            </p>
          )}
        </DialogBody>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Huỷ
          </Button>
          <Button onClick={handleExport} disabled={state === 'loading'}>
            {state === 'loading' && <Loader2 className="h-4 w-4 animate-spin" />}
            Xuất báo cáo
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function OptionCard({
  active,
  icon,
  label,
  description,
  onClick,
}: {
  active: boolean;
  icon?: ReactNode;
  label: string;
  description?: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'flex items-start gap-2 rounded-md border px-3 py-3 text-left transition-colors',
        active
          ? 'border-ocean-700 bg-ocean-100 text-ocean-900'
          : 'border-border-base bg-bg-panel text-text-main hover:bg-bg-strip'
      )}
    >
      {icon}
      <span>
        <span className="block text-md font-medium">{label}</span>
        {description && <span className="block text-sm text-text-sub">{description}</span>}
      </span>
    </button>
  );
}
