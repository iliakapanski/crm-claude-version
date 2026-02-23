
-- Table for supply/procurement materials per order
CREATE TABLE public.supply_materials (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  material_name TEXT NOT NULL,
  unit TEXT NOT NULL DEFAULT 'шт',
  qty_required NUMERIC NOT NULL DEFAULT 0,
  qty_received NUMERIC NOT NULL DEFAULT 0,
  supplier TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.supply_materials ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Managers can view supply materials"
  ON public.supply_materials FOR SELECT
  USING (has_role(auth.uid(), 'manager'::app_role) OR has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Managers can create supply materials"
  ON public.supply_materials FOR INSERT
  WITH CHECK (has_role(auth.uid(), 'manager'::app_role) OR has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Managers can update supply materials"
  ON public.supply_materials FOR UPDATE
  USING (has_role(auth.uid(), 'manager'::app_role) OR has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Managers can delete supply materials"
  ON public.supply_materials FOR DELETE
  USING (has_role(auth.uid(), 'manager'::app_role) OR has_role(auth.uid(), 'admin'::app_role));

CREATE INDEX idx_supply_materials_order_id ON public.supply_materials(order_id);

-- Trigger for updated_at
CREATE TRIGGER update_supply_materials_updated_at
  BEFORE UPDATE ON public.supply_materials
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();
