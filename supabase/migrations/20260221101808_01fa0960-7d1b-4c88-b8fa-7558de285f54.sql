CREATE POLICY "Constructor can delete own files"
ON public.order_files
FOR DELETE
USING (
  has_role(auth.uid(), 'constructor'::app_role)
  AND file_name LIKE 'constructor_%'
);