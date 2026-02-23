-- Allow anonymous uploads to order-files bucket
CREATE POLICY "Anyone can upload order files"
ON storage.objects
FOR INSERT
WITH CHECK (bucket_id = 'order-files');

-- Allow anonymous/authenticated to read order files (for admin signed URLs)
CREATE POLICY "Anyone can read order files"
ON storage.objects
FOR SELECT
USING (bucket_id = 'order-files');