CREATE TABLE public.news_posts (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  summary text,
  body text,
  drive_url text,
  image_url text,
  category text not null default 'news',
  published boolean not null default true,
  published_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
GRANT SELECT ON public.news_posts TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.news_posts TO authenticated;
GRANT ALL ON public.news_posts TO service_role;
ALTER TABLE public.news_posts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can read published news" ON public.news_posts FOR SELECT TO anon, authenticated USING (published = true);
CREATE POLICY "Admins can read all news" ON public.news_posts FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins can insert news" ON public.news_posts FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Admins can update news" ON public.news_posts FOR UPDATE TO authenticated USING (true);
CREATE POLICY "Admins can delete news" ON public.news_posts FOR DELETE TO authenticated USING (true);
CREATE TRIGGER update_news_posts_updated_at BEFORE UPDATE ON public.news_posts FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE INDEX news_posts_published_at_idx ON public.news_posts (published_at DESC);

CREATE TABLE public.integration_settings (
  id uuid primary key default gen_random_uuid(),
  provider text not null unique,
  label text,
  enabled boolean not null default false,
  base_url text,
  webhook_url text,
  api_key text,
  secret_key text,
  extra jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.integration_settings TO authenticated;
GRANT ALL ON public.integration_settings TO service_role;
ALTER TABLE public.integration_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins manage integrations" ON public.integration_settings FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE TRIGGER update_integration_settings_updated_at BEFORE UPDATE ON public.integration_settings FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();