
-- Storage bucket for background images
INSERT INTO storage.buckets (id, name, public) VALUES ('site-backgrounds', 'site-backgrounds', true);

-- Anyone can view background images
CREATE POLICY "Public read site backgrounds"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'site-backgrounds');

-- Only admins can upload
CREATE POLICY "Admins can upload site backgrounds"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'site-backgrounds' AND (has_role(auth.uid(), 'admin'::app_role)));

-- Admins can delete
CREATE POLICY "Admins can delete site backgrounds"
  ON storage.objects FOR DELETE
  USING (bucket_id = 'site-backgrounds' AND (has_role(auth.uid(), 'admin'::app_role)));
