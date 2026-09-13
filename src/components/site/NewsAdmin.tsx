import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Megaphone, Trash2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";

const SIGNED_URL_TTL_SECONDS = 60 * 60 * 24 * 365;
const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

export type NewsRow = {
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

export function NewsAdmin() {
  const [posts, setPosts] = useState<NewsRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("news");
  const [summary, setSummary] = useState("");
  const [body, setBody] = useState("");
  const [driveUrl, setDriveUrl] = useState("");
  const [published, setPublished] = useState(true);
  const [file, setFile] = useState<File | null>(null);

  async function load() {
    setLoading(true);
    const { data, error } = await supabase
      .from("news_posts")
      .select("*")
      .order("published_at", { ascending: false });
    if (error) toast.error(error.message);
    setPosts((data ?? []) as NewsRow[]);
    setLoading(false);
  }

  useEffect(() => {
    void load();
  }, []);

  async function uploadImage(): Promise<string | null> {
    if (!file) return null;
    if (file.size > MAX_IMAGE_BYTES) {
      throw new Error("Image must be 10 MB or smaller.");
    }
    const extension = file.name.split(".").pop()?.toLowerCase() ?? "jpg";
    const path = `${crypto.randomUUID()}.${extension}`;
    const { error: uploadError } = await supabase.storage
      .from("news-photos")
      .upload(path, file, { contentType: file.type, upsert: false });
    if (uploadError) throw new Error(uploadError.message);
    const { data, error: signError } = await supabase.storage
      .from("news-photos")
      .createSignedUrl(path, SIGNED_URL_TTL_SECONDS);
    if (signError) throw new Error(signError.message);
    return data?.signedUrl ?? null;
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!title.trim()) return toast.error("A title is required.");
    setBusy(true);
    try {
      const imageUrl = await uploadImage();
      const { error } = await supabase.from("news_posts").insert({
        title: title.trim(),
        category,
        summary: summary.trim() || null,
        body: body.trim() || null,
        drive_url: driveUrl.trim() || null,
        image_url: imageUrl,
        published,
      });
      if (error) throw new Error(error.message);
      toast.success(published ? "Announcement published" : "Draft saved");
      setTitle("");
      setSummary("");
      setBody("");
      setDriveUrl("");
      setFile(null);
      setCategory("news");
      setPublished(true);
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save the announcement.");
    } finally {
      setBusy(false);
    }
  }

  async function togglePublished(post: NewsRow) {
    const { error } = await supabase
      .from("news_posts")
      .update({ published: !post.published })
      .eq("id", post.id);
    if (error) return toast.error(error.message);
    setPosts((prev) => prev.map((p) => (p.id === post.id ? { ...p, published: !p.published } : p)));
  }

  async function remove(post: NewsRow) {
    const { error } = await supabase.from("news_posts").delete().eq("id", post.id);
    if (error) return toast.error(error.message);
    toast.success("Announcement deleted");
    setPosts((prev) => prev.filter((p) => p.id !== post.id));
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,420px)_1fr]">
      <Card className="border-border/60 h-fit">
        <CardContent className="p-6">
          <div className="mb-5 flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-primary/10 text-primary">
              <Megaphone className="h-5 w-5" />
            </span>
            <div>
              <h2 className="font-semibold">New announcement</h2>
              <p className="text-sm text-muted-foreground">Publishes to the public newsroom.</p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="grid gap-4">
            <div className="grid gap-2">
              <Label htmlFor="news-title">Title</Label>
              <Input
                id="news-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={200}
                required
              />
            </div>

            <div className="grid gap-2">
              <Label htmlFor="news-category">Category</Label>
              <Select value={category} onValueChange={setCategory}>
                <SelectTrigger id="news-category">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="news">News</SelectItem>
                  <SelectItem value="report">Impact report</SelectItem>
                  <SelectItem value="drive">Blood drive</SelectItem>
                  <SelectItem value="partnership">Partnership</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-2">
              <Label htmlFor="news-summary">Summary</Label>
              <Textarea
                id="news-summary"
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                maxLength={400}
                rows={2}
              />
            </div>

            <div className="grid gap-2">
              <Label htmlFor="news-body">Full text</Label>
              <Textarea
                id="news-body"
                value={body}
                onChange={(e) => setBody(e.target.value)}
                maxLength={5000}
                rows={5}
              />
            </div>

            <div className="grid gap-2">
              <Label htmlFor="news-drive">Attachment link (optional)</Label>
              <Input
                id="news-drive"
                type="url"
                value={driveUrl}
                onChange={(e) => setDriveUrl(e.target.value)}
                placeholder="https://drive.google.com/…"
              />
            </div>

            <div className="grid gap-2">
              <Label htmlFor="news-photo">Photo (optional, max 10 MB)</Label>
              <Input
                id="news-photo"
                type="file"
                accept="image/*"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              />
            </div>

            <div className="flex items-center justify-between rounded-lg border border-border px-4 py-3">
              <div>
                <Label htmlFor="news-published">Publish immediately</Label>
                <p className="text-xs text-muted-foreground">Turn off to save as a draft.</p>
              </div>
              <Switch id="news-published" checked={published} onCheckedChange={setPublished} />
            </div>

            <Button type="submit" variant="hero" disabled={busy}>
              <Upload className="h-4 w-4" />
              {busy ? "Saving…" : published ? "Publish announcement" : "Save draft"}
            </Button>
          </form>
        </CardContent>
      </Card>

      <div className="grid gap-3">
        {loading ? (
          <div className="rounded-xl border border-dashed border-border p-12 text-center text-muted-foreground">
            Loading…
          </div>
        ) : posts.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border p-12 text-center text-muted-foreground">
            No announcements yet.
          </div>
        ) : (
          posts.map((post) => (
            <Card key={post.id} className="border-border/60">
              <CardContent className="p-5 flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold">{post.title}</span>
                    <Badge variant="secondary" className="capitalize">
                      {post.category}
                    </Badge>
                    <Badge className={post.published ? "bg-emerald-600 text-white" : ""}>
                      {post.published ? "published" : "draft"}
                    </Badge>
                  </div>
                  {post.summary && <p className="mt-2 text-sm text-muted-foreground">{post.summary}</p>}
                  <div className="mt-1 text-xs text-muted-foreground">
                    {new Date(post.published_at).toLocaleString()}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Button variant="outline" size="sm" onClick={() => togglePublished(post)}>
                    {post.published ? "Unpublish" : "Publish"}
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => remove(post)}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
