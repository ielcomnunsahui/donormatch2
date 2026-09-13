import { Link } from "react-router-dom";
import { Mail, Phone, MapPin, Send } from "lucide-react";
import { PageShell } from "@/components/site/SiteHeader";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { SocialLinks } from "@/components/site/SocialLinks";

export default function ContactPage() {
  return (
    <PageShell>
      <section className="container mx-auto px-4 py-16">
        <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight">Contact DonorMatch.ng</h1>
        <p className="mt-3 max-w-2xl text-muted-foreground">
          Hospitals, donors, partners and press — we usually reply within one working day.
        </p>

        <div className="mt-10 grid gap-6 md:grid-cols-3">
          <Card className="rounded-2xl border-border shadow-card">
            <CardContent className="p-6">
              <Mail className="h-5 w-5 text-primary" />
              <div className="mt-3 font-semibold">Email</div>
              <a className="text-sm text-muted-foreground hover:text-foreground" href="mailto:hello@donormatch.ng">
                hello@donormatch.ng
              </a>
            </CardContent>
          </Card>
          <Card className="rounded-2xl border-border shadow-card">
            <CardContent className="p-6">
              <Phone className="h-5 w-5 text-primary" />
              <div className="mt-3 font-semibold">Phone / WhatsApp</div>
              <p className="text-sm text-muted-foreground">Share your number and we will call you back.</p>
            </CardContent>
          </Card>
          <Card className="rounded-2xl border-border shadow-card">
            <CardContent className="p-6">
              <MapPin className="h-5 w-5 text-primary" />
              <div className="mt-3 font-semibold">Coverage</div>
              <p className="text-sm text-muted-foreground">Lagos & Abuja pilot, expanding nationwide.</p>
            </CardContent>
          </Card>
        </div>

        <div className="mt-10">
          <div className="font-semibold">Follow us</div>
          <SocialLinks className="mt-3" />
        </div>

        <div className="mt-10 flex flex-wrap gap-3">
          <Button asChild variant="hero">
            <Link to="/partner">Partner with us <Send className="h-4 w-4" /></Link>
          </Button>
          <Button asChild variant="outline">
            <Link to="/institution">Register your hospital</Link>
          </Button>
        </div>
      </section>
    </PageShell>
  );
}
