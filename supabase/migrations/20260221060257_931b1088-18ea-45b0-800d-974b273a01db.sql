-- Allow staff to upload files to order-files bucket
CREATE POLICY "Staff can upload order files"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'order-files'
  AND (
    has_role(auth.uid(), 'admin'::app_role)
    OR has_role(auth.uid(), 'manager'::app_role)
    OR has_role(auth.uid(), 'constructor'::app_role)
    OR has_role(auth.uid(), 'supply'::app_role)
  )
);

-- Allow staff to read files from order-files bucket
CREATE POLICY "Staff can read order files"
ON storage.objects
FOR SELECT
TO authenticated
USING (
  bucket_id = 'order-files'
  AND (
    has_role(auth.uid(), 'admin'::app_role)
    OR has_role(auth.uid(), 'manager'::app_role)
    OR has_role(auth.uid(), 'constructor'::app_role)
    OR has_role(auth.uid(), 'supply'::app_role)
    OR has_role(auth.uid(), 'production'::app_role)
    OR has_role(auth.uid(), 'warehouse'::app_role)
  )
);

-- Allow anon to upload (for public order form submissions)
CREATE POLICY "Anon can upload order files to storage"
ON storage.objects
FOR INSERT
TO anon
WITH CHECK (bucket_id = 'order-files');