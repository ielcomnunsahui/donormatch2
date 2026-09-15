import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, CalendarDays } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";

type Post = {
  id: string;
  title: string;
  summary: string | null;
  image_url: string | null;
  category: string;
  published_at: string;
};

export function LatestNews() {
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase
      .from("news_posts")
      .select("id,title,summary,image_url,category,published_at")
      .eq("published", true)
      .order("published_at", { ascending: false })
      .limit(3)
      .then(({ data }) => {
        setPosts((data ?? []) as Post[]);
        setLoading(false);
      });
  }, []);

  if (loading || posts.length === 0) return null;

  return (
    <section id="newsroom" className="py-20 sm:py-28">
      <div className="container mx-auto px-4">
        <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
          <div>
            <Badge variant="secondary" className="mb-4 rounded-full border-0 bg-accent px-3 py-1 text-accent-foreground">
              Newsroom
            </Badge>
            <h2 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">
              Latest news & reports
            </h2>
          </div>
          <Button asChild variant="outline">
            <Link to="/reports">Visit the newsroom <ArrowRight className="h-4 w-4" /></Link>
          </Button>
        </div>

        <div className="grid items-start gap-7 md:grid-cols-3">
          {posts.map((p) => (
            <Link key={p.id} to="/reports" className="group">
              <Card className="h-full overflow-hidden border-border shadow-card transition-shadow group-hover:shadow-soft">
                {p.image_url && (
                  <div className="flex aspect-square w-full items-center justify-center bg-muted">
                    <img src={p.image_url} alt={p.title} loading="lazy" className="h-full w-full object-contain" />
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
                  <h3 className="mt-3 font-semibold leading-snug group-hover:text-primary">{p.title}</h3>
                  {p.summary && (
                    <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-muted-foreground">{p.summary}</p>
                  )}
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
