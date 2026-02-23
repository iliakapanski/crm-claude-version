
-- Add address storage fields to warehouse_items
ALTER TABLE public.warehouse_items ADD COLUMN IF NOT EXISTS barcode text;
ALTER TABLE public.warehouse_items ADD COLUMN IF NOT EXISTS zone text DEFAULT 'A';
ALTER TABLE public.warehouse_items ADD COLUMN IF NOT EXISTS shelf text;
ALTER TABLE public.warehouse_items ADD COLUMN IF NOT EXISTS row_num text;
ALTER TABLE public.warehouse_items ADD COLUMN IF NOT EXISTS cell text;
ALTER TABLE public.warehouse_items ADD COLUMN IF NOT EXISTS supplier_id uuid REFERENCES public.suppliers(id) ON DELETE SET NULL;
ALTER TABLE public.warehouse_items ADD COLUMN IF NOT EXISTS last_inventory_at timestamptz;
ALTER TABLE public.warehouse_items ADD COLUMN IF NOT EXISTS notes text;

-- Add order_id linking for movements (already exists) + more fields
ALTER TABLE public.warehouse_movements ADD COLUMN IF NOT EXISTS document_number text;
ALTER TABLE public.warehouse_movements ADD COLUMN IF NOT EXISTS movement_source text DEFAULT 'manual';

-- Warehouse can insert and delete movements
CREATE POLICY "Warehouse can insert movements" ON public.warehouse_movements FOR INSERT
  WITH CHECK (has_role(auth.uid(), 'warehouse'::app_role));

CREATE POLICY "Warehouse can view movements" ON public.warehouse_movements FOR SELECT
  USING (has_role(auth.uid(), 'warehouse'::app_role));

CREATE POLICY "Warehouse can delete movements" ON public.warehouse_movements FOR DELETE
  USING (has_role(auth.uid(), 'warehouse'::app_role));

-- Inventory checks table
CREATE TABLE public.warehouse_inventory_checks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id uuid REFERENCES public.warehouse_items(id) ON DELETE CASCADE NOT NULL,
  expected_qty numeric NOT NULL DEFAULT 0,
  actual_qty numeric NOT NULL DEFAULT 0,
  difference numeric NOT NULL DEFAULT 0,
  checked_by uuid NOT NULL,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.warehouse_inventory_checks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Staff can view inventory checks" ON public.warehouse_inventory_checks FOR SELECT
  USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) OR has_role(auth.uid(), 'warehouse'::app_role));

CREATE POLICY "Warehouse can insert inventory checks" ON public.warehouse_inventory_checks FOR INSERT
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) OR has_role(auth.uid(), 'warehouse'::app_role));

CREATE POLICY "Admin can delete inventory checks" ON public.warehouse_inventory_checks FOR DELETE
  USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role));
