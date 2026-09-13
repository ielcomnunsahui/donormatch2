import { useState } from "react";
import { z } from "zod";
import { toast } from "sonner";
import { Building2 } from "lucide-react";
import { PageShell } from "@/components/site/SiteHeader";
import { Toaster } from "@/components/ui/sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SuccessState } from "@/components/site/SuccessState";
import { supabase } from "@/integrations/supabase/client";

const schema = z.object({
  organization: z.string().trim().min(2, "Organization name required").max(120),
  contact_person: z.string().trim().min(2, "Contact person required").max(80),
  email: z.string().trim().email("Valid email required").max(160),
  phone: z.string().trim().min(7, "Valid phone required").max(20),
  partnership_type: z.string().min(1, "Select type"),
  message: z.string().trim().max(1000).optional().or(z.literal("")),
});

export default function PartnerPage() {
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const parsed = schema.safeParse(Object.fromEntries(fd.entries()));
    if (!parsed.success) {
      toast.error(parsed.error.issues[0].message);
      return;
    }
    setSubmitting(true);
    const payload = { ...parsed.data, message: parsed.data.message || null };
    const { error } = await supabase.from("partner_inquiries").insert(payload);
    setSubmitting(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    setDone(true);
  }

  return (
    <PageShell>
      <section className="gradient-hero">
        <div className="container mx-auto px-4 py-16 sm:py-20" id="contact">
          <div className="mx-auto max-w-2xl text-center">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Building2 className="h-6 w-6" />
            </div>
            <h1 className="text-3xl sm:text-5xl font-bold tracking-tight">Partner with DonorMatch.ng</h1>
            <p className="mt-4 text-lg text-muted-foreground">
              Hospitals, health agencies, corporates, and community drives — let's expand life-saving infrastructure together.
            </p>
          </div>
        </div>
      </section>

      <section className="container mx-auto px-4 py-16" id="form">
        {done ? (
          <SuccessState
            title="Thanks for reaching out!"
            message="Our partnerships team will review your message and get back to you within 2 business days."
            onReset={() => setDone(false)}
            resetLabel="Send another"
          />
        ) : (
          <div className="mx-auto max-w-2xl rounded-2xl border border-border bg-card p-8 shadow-soft">
            <h2 className="text-2xl font-bold">Contact form</h2>
            <p className="text-muted-foreground mt-1">Tell us a little about your organization.</p>
            <form onSubmit={handleSubmit} className="mt-6 grid gap-4 sm:grid-cols-2">
              <Field label="Name" id="contact_person"><Input id="contact_person" name="contact_person" required maxLength={80} /></Field>
              <Field label="Email" id="email"><Input id="email" name="email" type="email" required maxLength={160} /></Field>
              <Field label="Organization" id="organization"><Input id="organization" name="organization" required maxLength={120} /></Field>
              <Field label="Phone number" id="phone"><Input id="phone" name="phone" type="tel" required maxLength={20} /></Field>
              <div className="sm:col-span-2">
                <Field label="Type of partnership" id="partnership_type">
                  <Select name="partnership_type" required>
                    <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="hospital">Hospital network</SelectItem>
                      <SelectItem value="public">Public sector / health agency</SelectItem>
                      <SelectItem value="corporate">Corporate sponsor</SelectItem>
                      <SelectItem value="drive">Blood drive / community</SelectItem>
                    </SelectContent>
                  </Select>
                </Field>
              </div>
              <div className="sm:col-span-2">
                <Field label="Message" id="message">
                  <Textarea id="message" name="message" rows={5} maxLength={1000} placeholder="Tell us how you'd like to collaborate…" />
                </Field>
              </div>
              <div className="sm:col-span-2 pt-2">
                <Button type="submit" variant="hero" size="lg" disabled={submitting} className="w-full sm:w-auto">
                  {submitting ? "Sending…" : "Submit"}
                </Button>
              </div>
            </form>
          </div>
        )}
      </section>
      <Toaster richColors position="top-center" />
    </PageShell>
  );
}

function Field({ id, label, children }: { id: string; label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-2">
      <Label htmlFor={id}>{label}</Label>
      {children}
    </div>
  );
}
