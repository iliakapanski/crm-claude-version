
-- Fix order_comments INSERT policies - same RESTRICTIVE issue
DROP POLICY IF EXISTS "Managers can create order comments" ON public.order_comments;
DROP POLICY IF EXISTS "Staff can create order comments" ON public.order_comments;
DROP POLICY IF EXISTS "Managers can view order comments" ON public.order_comments;
DROP POLICY IF EXISTS "Staff can view order comments" ON public.order_comments;
DROP POLICY IF EXISTS "Managers can delete order comments" ON public.order_comments;

-- Recreate as PERMISSIVE
CREATE POLICY "Staff can insert order comments"
ON public.order_comments FOR INSERT TO authenticated
WITH CHECK (
  has_role(auth.uid(), 'admin'::app_role)
  OR has_role(auth.uid(), 'manager'::app_role)
  OR has_role(auth.uid(), 'constructor'::app_role)
  OR has_role(auth.uid(), 'supply'::app_role)
  OR has_role(auth.uid(), 'production'::app_role)
  OR has_role(auth.uid(), 'warehouse'::app_role)
);

CREATE POLICY "Staff can view order comments"
ON public.order_comments FOR SELECT TO authenticated
USING (
  has_role(auth.uid(), 'admin'::app_role)
  OR has_role(auth.uid(), 'manager'::app_role)
  OR has_role(auth.uid(), 'constructor'::app_role)
  OR has_role(auth.uid(), 'supply'::app_role)
  OR has_role(auth.uid(), 'production'::app_role)
  OR has_role(auth.uid(), 'warehouse'::app_role)
);

CREATE POLICY "Staff can delete order comments"
ON public.order_comments FOR DELETE TO authenticated
USING (
  has_role(auth.uid(), 'admin'::app_role)
  OR has_role(auth.uid(), 'manager'::app_role)
);
