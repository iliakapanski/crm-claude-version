
-- Global warehouse inventory (materials + finished goods)
CREATE TABLE public.warehouse_items (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'material',  -- 'material' | 'finished'
  unit TEXT NOT NULL DEFAULT 'шт',
  qty_on_hand NUMERIC NOT NULL DEFAULT 0,
  min_qty NUMERIC NOT NULL DEFAULT 0,
  location TEXT,
  order_id UUID REFERENCES public.orders(id) ON DELETE SET NULL,  -- for finished goods linked to order
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.warehouse_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Managers can view warehouse items"
  ON public.warehouse_items FOR SELECT
  USING (has_role(auth.uid(), 'manager'::app_role) OR has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Managers can create warehouse items"
  ON public.warehouse_items FOR INSERT
  WITH CHECK (has_role(auth.uid(), 'manager'::app_role) OR has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Managers can update warehouse items"
  ON public.warehouse_items FOR UPDATE
  USING (has_role(auth.uid(), 'manager'::app_role) OR has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Managers can delete warehouse items"
  ON public.warehouse_items FOR DELETE
  USING (has_role(auth.uid(), 'manager'::app_role) OR has_role(auth.uid(), 'admin'::app_role));

CREATE TRIGGER update_warehouse_items_updated_at
  BEFORE UPDATE ON public.warehouse_items
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Movement log (incoming, outgoing, write-off)
CREATE TABLE public.warehouse_movements (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  item_id UUID NOT NULL REFERENCES public.warehouse_items(id) ON DELETE CASCADE,
  order_id UUID REFERENCES public.orders(id) ON DELETE SET NULL,
  movement_type TEXT NOT NULL,  -- 'in' | 'out' | 'writeoff'
  qty NUMERIC NOT NULL,
  note TEXT,
  created_by UUID NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.warehouse_movements ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Managers can view warehouse movements"
  ON public.warehouse_movements FOR SELECT
  USING (has_role(auth.uid(), 'manager'::app_role) OR has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Managers can create warehouse movements"
  ON public.warehouse_movements FOR INSERT
  WITH CHECK (has_role(auth.uid(), 'manager'::app_role) OR has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Managers can delete warehouse movements"
  ON public.warehouse_movements FOR DELETE
  USING (has_role(auth.uid(), 'manager'::app_role) OR has_role(auth.uid(), 'admin'::app_role));

CREATE INDEX idx_warehouse_items_category ON public.warehouse_items(category);
CREATE INDEX idx_warehouse_items_order_id ON public.warehouse_items(order_id);
CREATE INDEX idx_warehouse_movements_item_id ON public.warehouse_movements(item_id);
CREATE INDEX idx_warehouse_movements_order_id ON public.warehouse_movements(order_id);
