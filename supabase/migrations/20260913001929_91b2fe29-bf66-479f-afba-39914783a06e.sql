CREATE POLICY "Admins can upload news photos" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'news-photos');
CREATE POLICY "Admins can read news photos" ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'news-photos');
CREATE POLICY "Admins can update news photos" ON storage.objects FOR UPDATE TO authenticated USING (bucket_id = 'news-photos');
CREATE POLICY "Admins can delete news photos" ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'news-photos');