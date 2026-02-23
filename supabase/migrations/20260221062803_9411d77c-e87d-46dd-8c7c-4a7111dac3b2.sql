
-- Drop ALL existing INSERT policies on order_files
DROP POLICY IF EXISTS "Admin can upload order files" ON public.order_files;
DROP POLICY IF EXISTS "Anon can upload order files" ON public.order_files;
DROP POLICY IF EXISTS "Authenticated users can upload their order files" ON public.order_files;
DROP POLICY IF EXISTS "Constructor can upload order files" ON public.order_files;
DROP POLICY IF EXISTS "Manager can upload order files" ON public.order_files;

-- Also drop SELECT/DELETE to recreate as PERMISSIVE
DROP POLICY IF EXISTS "Clients can view own order files" ON public.order_files;
DROP POLICY IF EXISTS "Managers can view order files" ON public.order_files;
DROP POLICY IF EXISTS "Staff can view order files" ON public.order_files;
DROP POLICY IF EXISTS "Managers can delete order files" ON public.order_files;

-- Recreate ALL as PERMISSIVE (default)
CREATE POLICY "Staff can insert order files"
ON public.order_files FOR INSERT TO authenticated
WITH CHECK (
  has_role(auth.uid(), 'admin'::app_role)
  OR has_role(auth.uid(), 'manager'::app_role)
  OR has_role(auth.uid(), 'constructor'::app_role)
  OR has_role(auth.uid(), 'supply'::app_role)
);

CREATE POLICY "Clients can insert own order files"
ON public.order_files FOR INSERT TO authenticated
WITH CHECK (
  EXISTS (SELECT 1 FROM orders WHERE orders.id = order_files.order_id AND orders.user_id = auth.uid())
);

CREATE POLICY "Anon can insert order files"
ON public.order_files FOR INSERT TO anon
WITH CHECK (true);

CREATE POLICY "Staff can view order files"
ON public.order_files FOR SELECT TO authenticated
USING (
  has_role(auth.uid(), 'admin'::app_role)
  OR has_role(auth.uid(), 'manager'::app_role)
  OR has_role(auth.uid(), 'constructor'::app_role)
  OR has_role(auth.uid(), 'supply'::app_role)
  OR has_role(auth.uid(), 'production'::app_role)
  OR has_role(auth.uid(), 'warehouse'::app_role)
);

CREATE POLICY "Clients can view own order files"
ON public.order_files FOR SELECT TO authenticated
USING (
  EXISTS (SELECT 1 FROM orders WHERE orders.id = order_files.order_id AND orders.user_id = auth.uid())
);

CREATE POLICY "Staff can delete order files"
ON public.order_files FOR DELETE TO authenticated
USING (
  has_role(auth.uid(), 'admin'::app_role)
  OR has_role(auth.uid(), 'manager'::app_role)
);
