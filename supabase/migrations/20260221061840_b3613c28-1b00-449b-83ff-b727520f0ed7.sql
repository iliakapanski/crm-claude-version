
-- Drop all restrictive INSERT policies on order_files
DROP POLICY IF EXISTS "Admin can upload order files" ON public.order_files;
DROP POLICY IF EXISTS "Anon can upload order files" ON public.order_files;
DROP POLICY IF EXISTS "Authenticated users can upload their order files" ON public.order_files;
DROP POLICY IF EXISTS "Constructor can upload order files" ON public.order_files;
DROP POLICY IF EXISTS "Manager can upload order files" ON public.order_files;

-- Recreate as PERMISSIVE (any one passing is enough)
CREATE POLICY "Admin can upload order files"
ON public.order_files FOR INSERT
TO authenticated
WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Manager can upload order files"
ON public.order_files FOR INSERT
TO authenticated
WITH CHECK (has_role(auth.uid(), 'manager'::app_role));

CREATE POLICY "Constructor can upload order files"
ON public.order_files FOR INSERT
TO authenticated
WITH CHECK (has_role(auth.uid(), 'constructor'::app_role));

CREATE POLICY "Anon can upload order files"
ON public.order_files FOR INSERT
TO anon
WITH CHECK (true);

CREATE POLICY "Authenticated users can upload their order files"
ON public.order_files FOR INSERT
TO authenticated
WITH CHECK (EXISTS (
  SELECT 1 FROM orders
  WHERE orders.id = order_files.order_id AND orders.user_id = auth.uid()
));
