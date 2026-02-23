
-- Fix order_files table: require authentication and order ownership
DROP POLICY "Anyone can upload order files" ON public.order_files;
CREATE POLICY "Authenticated users can upload their order files"
  ON public.order_files FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.orders
      WHERE orders.id = order_files.order_id
      AND orders.user_id = auth.uid()
    )
  );

-- Fix storage: require authentication for uploads
DROP POLICY IF EXISTS "Anyone can upload order files to storage" ON storage.objects;
CREATE POLICY "Authenticated users can upload to order files storage"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'order-files');

-- Add storage DELETE policy for managers
CREATE POLICY "Managers can delete order files from storage"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'order-files' AND
    (public.has_role(auth.uid(), 'manager'::app_role) OR public.has_role(auth.uid(), 'admin'::app_role))
  );
