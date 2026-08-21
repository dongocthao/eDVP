-- =============================================================================
-- fn_dashboard_summary — RPC nền cho GET /api/dashboard/summary (Spec_05_Dashboard.md §2.3)
-- Chạy 1 lần trong Supabase SQL editor (hoặc đưa vào migration) sau khi đã áp
-- dụng DVP_Database_Schema_v1.2.sql.
--
-- SECURITY INVOKER (mặc định): hàm chạy dưới quyền của người gọi (auth.uid()),
-- nên mọi truy vấn bên trong vẫn bị RLS lọc như bình thường — khớp quyết định
-- đã chốt ở Spec_05 §3 / Consolidated C5.4: "Dashboard lọc ngầm theo quyền thật
-- của user, không có ngoại lệ cho Ban Giám Đốc".
--
-- Giả định (ghi rõ vì spec không nói cụ thể mọi chi tiết):
--  - "Tổng chuyến (năm)" mặc định p_year = năm hiện tại nếu FE không truyền.
--  - ktrend so với "kỳ trước" = cùng bộ lọc nhưng p_year - 1 (áp dụng cho
--    total_voyages, total_documents, overdue_documents — không áp dụng cho
--    sufficient_ratio/storage vì ít ý nghĩa khi so kỳ).
--  - "Dung lượng lưu trữ" cộng dồn TẤT CẢ document_version chưa xoá mềm (không
--    chỉ bản hiện hành) vì mọi bản đều chiếm dung lượng lưu trữ thật.
--  - Mức ưu tiên Cao/TB/Thấp: percentile theo priority_score trong toàn bộ tập
--    voyage đang mở có thiếu chứng từ (không chỉ top 10 hiển thị) — top 20% =
--    Cao (đúng đề xuất đã chốt), 20-50% = TB, còn lại = Thấp.
-- =============================================================================

CREATE OR REPLACE FUNCTION public.fn_dashboard_summary(
  p_year           INT DEFAULT NULL,
  p_vessel_id      UUID DEFAULT NULL,
  p_operation_type core.vessel_operation_type DEFAULT NULL
) RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
AS $$
DECLARE
  v_year INT := COALESCE(p_year, EXTRACT(YEAR FROM now())::INT);
  v_prev_year INT := v_year - 1;

  v_total_voyages INT;
  v_prev_total_voyages INT;
  v_total_documents INT;
  v_prev_total_documents INT;
  v_sufficient_voyages INT;
  v_voyages_for_ratio INT;
  v_overdue_documents INT;
  v_prev_overdue_documents INT;
  v_storage_bytes BIGINT;

  v_monthly_voyages JSONB;
  v_donut JSONB;
  v_top_vessels JSONB;
  v_urgent_voyages JSONB;

  v_result JSONB;
BEGIN
  -- ---------- KPI: tổng số chuyến trong năm + trend ----------
  SELECT COUNT(*) INTO v_total_voyages
  FROM core.voyage v
  WHERE v.deleted_at IS NULL
    AND v.voyage_year = v_year
    AND (p_vessel_id IS NULL OR v.vessel_id = p_vessel_id)
    AND (p_operation_type IS NULL OR v.operation_type = p_operation_type);

  SELECT COUNT(*) INTO v_prev_total_voyages
  FROM core.voyage v
  WHERE v.deleted_at IS NULL
    AND v.voyage_year = v_prev_year
    AND (p_vessel_id IS NULL OR v.vessel_id = p_vessel_id)
    AND (p_operation_type IS NULL OR v.operation_type = p_operation_type);

  -- ---------- KPI: tổng chứng từ lưu trữ (theo voyage khớp filter) + trend ----------
  SELECT COUNT(*) INTO v_total_documents
  FROM docs.document d
  JOIN core.voyage v ON v.id = d.voyage_id
  WHERE d.deleted_at IS NULL AND v.deleted_at IS NULL
    AND v.voyage_year = v_year
    AND (p_vessel_id IS NULL OR v.vessel_id = p_vessel_id)
    AND (p_operation_type IS NULL OR v.operation_type = p_operation_type);

  SELECT COUNT(*) INTO v_prev_total_documents
  FROM docs.document d
  JOIN core.voyage v ON v.id = d.voyage_id
  WHERE d.deleted_at IS NULL AND v.deleted_at IS NULL
    AND v.voyage_year = v_prev_year
    AND (p_vessel_id IS NULL OR v.vessel_id = p_vessel_id)
    AND (p_operation_type IS NULL OR v.operation_type = p_operation_type);

  -- ---------- KPI: % hồ sơ đủ chứng từ bắt buộc (100% mandatory = sufficient) ----------
  WITH voyage_mandatory_check AS (
    SELECT v.id,
      COUNT(d.id) FILTER (WHERE d.mandatory) AS mandatory_total,
      COUNT(d.id) FILTER (WHERE d.mandatory AND d.status = 'sufficient') AS mandatory_sufficient
    FROM core.voyage v
    LEFT JOIN docs.document d ON d.voyage_id = v.id AND d.deleted_at IS NULL
    WHERE v.deleted_at IS NULL
      AND v.voyage_year = v_year
      AND (p_vessel_id IS NULL OR v.vessel_id = p_vessel_id)
      AND (p_operation_type IS NULL OR v.operation_type = p_operation_type)
    GROUP BY v.id
  )
  SELECT COUNT(*) FILTER (WHERE mandatory_total = mandatory_sufficient), COUNT(*)
  INTO v_sufficient_voyages, v_voyages_for_ratio
  FROM voyage_mandatory_check;

  -- ---------- KPI: chứng từ quá hạn bổ sung + trend ----------
  SELECT COUNT(*) INTO v_overdue_documents
  FROM docs.document d
  JOIN core.voyage v ON v.id = d.voyage_id
  WHERE d.deleted_at IS NULL AND v.deleted_at IS NULL AND d.status = 'overdue'
    AND v.voyage_year = v_year
    AND (p_vessel_id IS NULL OR v.vessel_id = p_vessel_id)
    AND (p_operation_type IS NULL OR v.operation_type = p_operation_type);

  SELECT COUNT(*) INTO v_prev_overdue_documents
  FROM docs.document d
  JOIN core.voyage v ON v.id = d.voyage_id
  WHERE d.deleted_at IS NULL AND v.deleted_at IS NULL AND d.status = 'overdue'
    AND v.voyage_year = v_prev_year
    AND (p_vessel_id IS NULL OR v.vessel_id = p_vessel_id)
    AND (p_operation_type IS NULL OR v.operation_type = p_operation_type);

  -- ---------- KPI: dung lượng lưu trữ ----------
  SELECT COALESCE(SUM(dv.file_size_bytes), 0) INTO v_storage_bytes
  FROM docs.document_version dv
  JOIN docs.document d ON d.id = dv.document_id
  JOIN core.voyage v ON v.id = d.voyage_id
  WHERE dv.deleted_at IS NULL AND d.deleted_at IS NULL AND v.deleted_at IS NULL
    AND v.voyage_year = v_year
    AND (p_vessel_id IS NULL OR v.vessel_id = p_vessel_id)
    AND (p_operation_type IS NULL OR v.operation_type = p_operation_type);

  -- ---------- Bar chart: chuyến khởi tạo theo tháng (trong năm đang chọn) ----------
  SELECT COALESCE(jsonb_agg(t ORDER BY t.month), '[]'::jsonb) INTO v_monthly_voyages
  FROM (
    SELECT to_char(date_trunc('month', v.created_at), 'YYYY-MM') AS month, COUNT(*) AS count
    FROM core.voyage v
    WHERE v.deleted_at IS NULL
      AND v.voyage_year = v_year
      AND (p_vessel_id IS NULL OR v.vessel_id = p_vessel_id)
      AND (p_operation_type IS NULL OR v.operation_type = p_operation_type)
    GROUP BY 1
  ) t;

  -- ---------- Donut: tỷ lệ chứng từ theo trạng thái (khớp KPI "Tổng chứng từ") ----------
  SELECT COALESCE(jsonb_agg(t), '[]'::jsonb) INTO v_donut
  FROM (
    SELECT d.status, COUNT(*) AS count
    FROM docs.document d
    JOIN core.voyage v ON v.id = d.voyage_id
    WHERE d.deleted_at IS NULL AND v.deleted_at IS NULL
      AND v.voyage_year = v_year
      AND (p_vessel_id IS NULL OR v.vessel_id = p_vessel_id)
      AND (p_operation_type IS NULL OR v.operation_type = p_operation_type)
    GROUP BY d.status
  ) t;

  -- ---------- Top tàu có nhiều chứng từ thiếu/quá hạn nhất ----------
  SELECT COALESCE(jsonb_agg(t), '[]'::jsonb) INTO v_top_vessels
  FROM (
    SELECT ve.id AS vessel_id, ve.name AS vessel_name, COUNT(d.id) AS missing_overdue_count
    FROM docs.document d
    JOIN core.voyage v ON v.id = d.voyage_id
    JOIN core.vessel ve ON ve.id = v.vessel_id
    WHERE d.deleted_at IS NULL AND v.deleted_at IS NULL
      AND d.status IN ('missing', 'overdue')
      AND v.voyage_year = v_year
      AND (p_vessel_id IS NULL OR v.vessel_id = p_vessel_id)
      AND (p_operation_type IS NULL OR v.operation_type = p_operation_type)
    GROUP BY ve.id, ve.name
    HAVING COUNT(d.id) > 0
    ORDER BY COUNT(d.id) DESC
    LIMIT 10
  ) t;

  -- ---------- Chuyến cần xử lý gấp (priority_score, top 10) ----------
  WITH voyage_missing AS (
    SELECT v.id AS voyage_id, v.voyage_code, v.vessel_id, ve.name AS vessel_name, v.end_date,
      GREATEST((v.end_date - CURRENT_DATE), 1) AS days_remaining,
      COUNT(d.id) FILTER (WHERE d.status IN ('missing', 'overdue')) AS missing_count
    FROM core.voyage v
    JOIN core.vessel ve ON ve.id = v.vessel_id
    LEFT JOIN docs.document d ON d.voyage_id = v.id AND d.deleted_at IS NULL
    WHERE v.deleted_at IS NULL AND v.status = 'open'
      AND v.voyage_year = v_year
      AND (p_vessel_id IS NULL OR v.vessel_id = p_vessel_id)
      AND (p_operation_type IS NULL OR v.operation_type = p_operation_type)
    GROUP BY v.id, v.voyage_code, v.vessel_id, ve.name, v.end_date
  ),
  scored AS (
    SELECT *,
      (missing_count::numeric / GREATEST(days_remaining, 1)) AS priority_score
    FROM voyage_missing
    WHERE missing_count > 0
  ),
  bucketed AS (
    SELECT *,
      NTILE(5) OVER (ORDER BY priority_score DESC) AS bucket
    FROM scored
  )
  SELECT COALESCE(jsonb_agg(t ORDER BY t.priority_score DESC), '[]'::jsonb) INTO v_urgent_voyages
  FROM (
    SELECT voyage_id, voyage_code, vessel_id, vessel_name, end_date, days_remaining,
      missing_count, ROUND(priority_score, 4) AS priority_score,
      CASE WHEN bucket = 1 THEN 'high' WHEN bucket <= 3 THEN 'medium' ELSE 'low' END AS priority_level
    FROM bucketed
    ORDER BY priority_score DESC
    LIMIT 10
  ) t;

  -- ---------- Gộp kết quả ----------
  SELECT jsonb_build_object(
    'kpis', jsonb_build_object(
      'total_voyages', v_total_voyages,
      'total_voyages_trend', CASE WHEN v_prev_total_voyages > 0
        THEN (v_total_voyages - v_prev_total_voyages)::numeric / v_prev_total_voyages ELSE NULL END,
      'total_documents', v_total_documents,
      'total_documents_trend', CASE WHEN v_prev_total_documents > 0
        THEN (v_total_documents - v_prev_total_documents)::numeric / v_prev_total_documents ELSE NULL END,
      'sufficient_ratio', CASE WHEN v_voyages_for_ratio > 0
        THEN v_sufficient_voyages::numeric / v_voyages_for_ratio ELSE 0 END,
      'overdue_documents', v_overdue_documents,
      'overdue_documents_trend', CASE WHEN v_prev_overdue_documents > 0
        THEN (v_overdue_documents - v_prev_overdue_documents)::numeric / v_prev_overdue_documents ELSE NULL END,
      'storage_bytes', v_storage_bytes
    ),
    'monthly_voyages', v_monthly_voyages,
    'document_status_donut', v_donut,
    'top_vessels', v_top_vessels,
    'urgent_voyages', v_urgent_voyages
  ) INTO v_result;

  RETURN v_result;
END;
$$;

COMMENT ON FUNCTION public.fn_dashboard_summary IS
  'Nền cho GET /api/dashboard/summary (Spec_05_Dashboard.md). SECURITY INVOKER
   để RLS (security.fn_has_permission qua các policy p_voyage_select/p_document_select)
   tự lọc theo quyền thật của người gọi — không có ngoại lệ, kể cả Ban Giám Đốc.';

GRANT EXECUTE ON FUNCTION public.fn_dashboard_summary TO authenticated;
