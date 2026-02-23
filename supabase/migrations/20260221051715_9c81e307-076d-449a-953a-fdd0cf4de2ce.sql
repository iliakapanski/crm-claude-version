
-- Allow new roles to SELECT orders
CREATE POLICY "Staff can view all orders"
ON public.orders FOR SELECT TO authenticated
USING (
  has_role(auth.uid(), 'constructor') OR
  has_role(auth.uid(), 'supply') OR
  has_role(auth.uid(), 'production') OR
  has_role(auth.uid(), 'warehouse')
);

-- Allow new roles to UPDATE orders (status changes)
CREATE POLICY "Staff can update orders"
ON public.orders FOR UPDATE TO authenticated
USING (
  has_role(auth.uid(), 'constructor') OR
  has_role(auth.uid(), 'supply') OR
  has_role(auth.uid(), 'production') OR
  has_role(auth.uid(), 'warehouse')
);

-- Allow new roles to view order files
CREATE POLICY "Staff can view order files"
ON public.order_files FOR SELECT TO authenticated
USING (
  has_role(auth.uid(), 'constructor') OR
  has_role(auth.uid(), 'supply') OR
  has_role(auth.uid(), 'production') OR
  has_role(auth.uid(), 'warehouse')
);

-- Constructor can upload files
CREATE POLICY "Constructor can upload order files"
ON public.order_files FOR INSERT TO authenticated
WITH CHECK (has_role(auth.uid(), 'constructor'));

-- Allow new roles to view order comments
CREATE POLICY "Staff can view order comments"
ON public.order_comments FOR SELECT TO authenticated
USING (
  has_role(auth.uid(), 'constructor') OR
  has_role(auth.uid(), 'supply') OR
  has_role(auth.uid(), 'production') OR
  has_role(auth.uid(), 'warehouse')
);

-- Allow new roles to create comments
CREATE POLICY "Staff can create order comments"
ON public.order_comments FOR INSERT TO authenticated
WITH CHECK (
  has_role(auth.uid(), 'constructor') OR
  has_role(auth.uid(), 'supply') OR
  has_role(auth.uid(), 'production') OR
  has_role(auth.uid(), 'warehouse')
);

-- Allow new roles to view order blanks
CREATE POLICY "Staff can view order blanks"
ON public.order_blanks FOR SELECT TO authenticated
USING (
  has_role(auth.uid(), 'constructor') OR
  has_role(auth.uid(), 'supply') OR
  has_role(auth.uid(), 'production') OR
  has_role(auth.uid(), 'warehouse')
);

-- Allow new roles to view supply materials
CREATE POLICY "Staff can view supply materials"
ON public.supply_materials FOR SELECT TO authenticated
USING (
  has_role(auth.uid(), 'constructor') OR
  has_role(auth.uid(), 'supply') OR
  has_role(auth.uid(), 'production') OR
  has_role(auth.uid(), 'warehouse')
);

-- Supply manages supply materials
CREATE POLICY "Supply can manage supply materials"
ON public.supply_materials FOR INSERT TO authenticated
WITH CHECK (has_role(auth.uid(), 'supply'));

CREATE POLICY "Supply can update supply materials"
ON public.supply_materials FOR UPDATE TO authenticated
USING (has_role(auth.uid(), 'supply'));

-- Allow new roles to view warehouse items
CREATE POLICY "Staff can view warehouse items"
ON public.warehouse_items FOR SELECT TO authenticated
USING (
  has_role(auth.uid(), 'constructor') OR
  has_role(auth.uid(), 'supply') OR
  has_role(auth.uid(), 'production') OR
  has_role(auth.uid(), 'warehouse')
);

-- Warehouse manages warehouse items
CREATE POLICY "Warehouse can manage warehouse items"
ON public.warehouse_items FOR INSERT TO authenticated
WITH CHECK (has_role(auth.uid(), 'warehouse'));

CREATE POLICY "Warehouse can update warehouse items"
ON public.warehouse_items FOR UPDATE TO authenticated
USING (has_role(auth.uid(), 'warehouse'));

-- Staff can view own roles
CREATE POLICY "Staff can view own roles"
ON public.user_roles FOR SELECT TO authenticated
USING (user_id = auth.uid());
