import { useEffect, useState } from "react";
import { ArrowRight, CalendarDays, ExternalLink, Megaphone } from "lucide-react";
import { PageShell } from "@/components/site/SiteHeader";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { linkify } from "@/lib/linkify";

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
  const [selectedPost, setSelectedPost] = useState<NewsPost | null>(null);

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
        <div className="container mx-auto max-w-6xl px-4 py-12 sm:py-16">
          <Badge className="mb-3 border-0 bg-primary text-primary-foreground">Newsroom</Badge>
          <h1 className="font-display text-3xl font-bold sm:text-4xl">
            Reports, news & announcements
          </h1>
          <p className="mt-3 max-w-2xl text-muted-foreground">
            Updates from the DonorMatch.ng team: impact reports, blood drives, partnerships and platform news.
          </p>
        </div>
      </section>

      <section className="container mx-auto max-w-6xl px-4 py-10 sm:py-14">
        {loading ? (
          <p className="text-muted-foreground">Loading updates…</p>
        ) : posts.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border p-14 text-center">
            <Megaphone className="mx-auto h-8 w-8 text-muted-foreground" />
            <p className="mt-3 text-muted-foreground">No announcements published yet. Please check back soon.</p>
          </div>
        ) : (
          <div className="grid items-start gap-7 md:grid-cols-2 lg:grid-cols-3">
            {posts.map((p) => (
              <Card key={p.id} className="overflow-hidden border-border/80 shadow-card">
                {p.image_url && (
                  <div className="flex aspect-square w-full items-center justify-center bg-muted">
                    <img
                      src={p.image_url}
                      alt={p.title}
                      loading="lazy"
                      className="h-full w-full object-contain"
                    />
                  </div>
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
                  {p.summary && <p className="mt-3 line-clamp-3 text-sm leading-relaxed text-muted-foreground">{p.summary}</p>}
                  <Button variant="navy" className="mt-5 w-full" onClick={() => setSelectedPost(p)}>
                    Read announcement <ArrowRight />
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>

      <Dialog open={!!selectedPost} onOpenChange={(open) => !open && setSelectedPost(null)}>
        <DialogContent className="max-h-[92vh] overflow-y-auto p-0 sm:max-w-3xl">
          {selectedPost && (
            <article>
              {selectedPost.image_url && (
                <div className="flex w-full items-center justify-center bg-muted">
                  <img src={selectedPost.image_url} alt={selectedPost.title} className="max-h-[70vh] w-full object-contain" />
                </div>
              )}
              <div className="p-6 sm:p-9">
                <DialogHeader className="text-left">
                  <div className="mb-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    <Badge variant="secondary" className="capitalize">{selectedPost.category}</Badge>
                    <span className="flex items-center gap-1">
                      <CalendarDays className="h-3.5 w-3.5" />
                      {new Date(selectedPost.published_at).toLocaleDateString("en-NG", { day: "numeric", month: "long", year: "numeric" })}
                    </span>
                  </div>
                  <DialogTitle className="pr-6 text-2xl leading-tight sm:text-3xl">{selectedPost.title}</DialogTitle>
                  {selectedPost.summary && <DialogDescription className="pt-2 text-base leading-relaxed">{linkify(selectedPost.summary)}</DialogDescription>}
                </DialogHeader>
                {selectedPost.body && (
                  <div className="mt-6 whitespace-pre-line text-[15px] leading-7 text-foreground/85">{linkify(selectedPost.body)}</div>
                )}
                {selectedPost.drive_url && (
                  <Button asChild variant="soft" className="mt-7">
                    <a href={selectedPost.drive_url} target="_blank" rel="noopener noreferrer">
                      Open attached document <ExternalLink />
                    </a>
                  </Button>
                )}
              </div>
            </article>
          )}
        </DialogContent>
      </Dialog>
    </PageShell>
  );
}
