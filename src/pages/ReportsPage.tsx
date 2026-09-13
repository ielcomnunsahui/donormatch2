import { useEffect, useState } from "react";
import { CalendarDays, ExternalLink, Megaphone } from "lucide-react";
import { PageShell } from "@/components/site/SiteHeader";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

export type NewsPost = {
  id: string;
  title: string;
  summary: string | null;
  body: string | null;
  drive_url: string | null;
  image_url: string | null;
  category: string;
  published: boolean;
  published_at: string;
};

export default function ReportsPage() {
  const [posts, setPosts] = useState<NewsPost[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase
      .from("news_posts")
      .select("*")
      .eq("published", true)
      .order("published_at", { ascending: false })
      .then(({ data }) => {
        setPosts((data ?? []) as NewsPost[]);
        setLoading(false);
      });
  }, []);

  return (
    <PageShell>
      <section className="border-b border-border bg-secondary/30">
        <div className="container mx-auto px-4 py-14">
          <Badge className="bg-primary text-primary-foreground border-0 mb-3">Newsroom</Badge>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight">
            Reports, news & announcements
          </h1>
          <p className="mt-3 max-w-2xl text-muted-foreground">
            Updates from the DonorMatch.ng team: impact reports, blood drives, partnerships and platform news.
          </p>
        </div>
      </section>

      <section className="container mx-auto px-4 py-12">
        {loading ? (
          <p className="text-muted-foreground">Loading updates…</p>
        ) : posts.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border p-14 text-center">
            <Megaphone className="mx-auto h-8 w-8 text-muted-foreground" />
            <p className="mt-3 text-muted-foreground">No announcements published yet. Please check back soon.</p>
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {posts.map((p) => (
              <Card key={p.id} className="overflow-hidden rounded-2xl border-border shadow-card">
                {p.image_url && (
                  <img
                    src={p.image_url}
                    alt={p.title}
                    loading="lazy"
                    className="h-44 w-full object-cover"
                  />
                )}
                <CardContent className="p-6">
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Badge variant="secondary" className="capitalize">{p.category}</Badge>
                    <span className="flex items-center gap-1">
                      <CalendarDays className="h-3.5 w-3.5" />
                      {new Date(p.published_at).toLocaleDateString()}
                    </span>
                  </div>
                  <h2 className="mt-3 text-lg font-semibold leading-snug">{p.title}</h2>
                  {p.summary && <p className="mt-2 text-sm text-muted-foreground">{p.summary}</p>}
                  {p.body && <p className="mt-3 whitespace-pre-line text-sm leading-relaxed">{p.body}</p>}
                  {p.drive_url && (
                    <Button asChild variant="soft" size="sm" className="mt-4">
                      <a href={p.drive_url} target="_blank" rel="noopener noreferrer">
                        Open document <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    </Button>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>
    </PageShell>
  );
}
