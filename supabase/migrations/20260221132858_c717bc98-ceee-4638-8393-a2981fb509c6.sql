
-- Suppliers directory
CREATE TABLE public.suppliers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  contact_person text,
  phone text,
  email text,
  address text,
  category text DEFAULT 'general',
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.suppliers ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Staff can view suppliers" ON public.suppliers FOR SELECT
  USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) OR has_role(auth.uid(), 'supply'::app_role));

CREATE POLICY "Supply and admin can insert suppliers" ON public.suppliers FOR INSERT
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) OR has_role(auth.uid(), 'supply'::app_role));

CREATE POLICY "Supply and admin can update suppliers" ON public.suppliers FOR UPDATE
  USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) OR has_role(auth.uid(), 'supply'::app_role));

CREATE POLICY "Admin can delete suppliers" ON public.suppliers FOR DELETE
  USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role));

-- Supplier prices (editable table)
CREATE TABLE public.supplier_prices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  supplier_id uuid REFERENCES public.suppliers(id) ON DELETE CASCADE NOT NULL,
  material_name text NOT NULL,
  price numeric NOT NULL DEFAULT 0,
  unit text NOT NULL DEFAULT 'шт',
  currency text NOT NULL DEFAULT 'KZT',
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.supplier_prices ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Staff can view supplier prices" ON public.supplier_prices FOR SELECT
  USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) OR has_role(auth.uid(), 'supply'::app_role));

CREATE POLICY "Supply can insert supplier prices" ON public.supplier_prices FOR INSERT
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) OR has_role(auth.uid(), 'supply'::app_role));

CREATE POLICY "Supply can update supplier prices" ON public.supplier_prices FOR UPDATE
  USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) OR has_role(auth.uid(), 'supply'::app_role));

CREATE POLICY "Admin can delete supplier prices" ON public.supplier_prices FOR DELETE
  USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role));

-- Supplier price files (uploaded PDFs/Excel)
CREATE TABLE public.supplier_price_files (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  supplier_id uuid REFERENCES public.suppliers(id) ON DELETE CASCADE NOT NULL,
  file_name text NOT NULL,
  file_path text NOT NULL,
  file_type text,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.supplier_price_files ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Staff can view price files" ON public.supplier_price_files FOR SELECT
  USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) OR has_role(auth.uid(), 'supply'::app_role));

CREATE POLICY "Supply can insert price files" ON public.supplier_price_files FOR INSERT
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) OR has_role(auth.uid(), 'supply'::app_role));

CREATE POLICY "Admin can delete price files" ON public.supplier_price_files FOR DELETE
  USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role));

-- Supply deliveries (schedule)
CREATE TABLE public.supply_deliveries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid REFERENCES public.orders(id) ON DELETE CASCADE,
  supplier_id uuid REFERENCES public.suppliers(id) ON DELETE SET NULL,
  material_name text NOT NULL,
  qty numeric NOT NULL DEFAULT 0,
  unit text NOT NULL DEFAULT 'шт',
  expected_date date,
  actual_date date,
  status text NOT NULL DEFAULT 'planned',
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.supply_deliveries ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Staff can view deliveries" ON public.supply_deliveries FOR SELECT
  USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) OR has_role(auth.uid(), 'supply'::app_role));

CREATE POLICY "Supply can insert deliveries" ON public.supply_deliveries FOR INSERT
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) OR has_role(auth.uid(), 'supply'::app_role));

CREATE POLICY "Supply can update deliveries" ON public.supply_deliveries FOR UPDATE
  USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) OR has_role(auth.uid(), 'supply'::app_role));

CREATE POLICY "Admin can delete deliveries" ON public.supply_deliveries FOR DELETE
  USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role));

-- Add supplier_id to supply_materials for linking
ALTER TABLE public.supply_materials ADD COLUMN IF NOT EXISTS supplier_id uuid REFERENCES public.suppliers(id) ON DELETE SET NULL;
ALTER TABLE public.supply_materials ADD COLUMN IF NOT EXISTS price numeric DEFAULT 0;

-- Storage bucket for supplier price files
INSERT INTO storage.buckets (id, name, public) VALUES ('supplier-files', 'supplier-files', false) ON CONFLICT DO NOTHING;

CREATE POLICY "Staff can view supplier files" ON storage.objects FOR SELECT
  USING (bucket_id = 'supplier-files' AND (
    has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) OR has_role(auth.uid(), 'supply'::app_role)
  ));

CREATE POLICY "Supply can upload supplier files" ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'supplier-files' AND (
    has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) OR has_role(auth.uid(), 'supply'::app_role)
  ));

CREATE POLICY "Admin can delete supplier files" ON storage.objects FOR DELETE
  USING (bucket_id = 'supplier-files' AND (
    has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role)
  ));
