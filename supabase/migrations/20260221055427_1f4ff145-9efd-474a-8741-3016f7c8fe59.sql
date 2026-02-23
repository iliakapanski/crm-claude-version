-- Allow admin to upload order files
CREATE POLICY "Admin can upload order files"
ON public.order_files
FOR INSERT
TO authenticated
WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

-- Allow manager to upload order files
CREATE POLICY "Manager can upload order files"
ON public.order_files
FOR INSERT
TO authenticated
WITH CHECK (has_role(auth.uid(), 'manager'::app_role));