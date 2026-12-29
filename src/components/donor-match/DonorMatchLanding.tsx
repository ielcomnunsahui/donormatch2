import { type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Toaster } from "@/components/ui/sonner";
import {
  Activity, AlertTriangle, BellRing, Bot, Building2, CheckCircle2, ClipboardList,
  Clock, Droplet, Gauge, Gift, HandHeart, Heart, Hospital, MapPin, MessageSquare,
  Navigation, Phone, Send, ShieldCheck, Sparkles, TrendingUp, UserCheck, Users
} from "lucide-react";
import heroMap from "@/assets/hero-map.jpg";
import { BrandLogo } from "@/components/site/BrandLogo";
import { MobileNav } from "@/components/site/MobileNav";
import { LatestNews } from "@/components/site/LatestNews";

export function DonorMatchLanding() {
  return (
    <div className="min-h-screen bg-background text-foreground pb-20 lg:pb-0">
      <Nav />
      <main>
        <Hero />
        <Problem />
        <Solution />
        <HowItWorks />
        <UserFlows />
        <ImpactLoop />
        <Features />
        <DashboardPreview />
        <BusinessModel />
        <LatestNews />
        <CTA />
      </main>
      <Footer />
      {/* Subtle mobile-only thumb bar prompting immediate donation */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-background/95 px-4 py-2.5 backdrop-blur-lg lg:hidden">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="truncate text-xs font-bold text-foreground">Save up to 3 lives today</div>
            <div className="truncate text-[11px] text-muted-foreground">Find a blood bank near you</div>
          </div>
          <Button asChild variant="hero" size="sm" className="shrink-0">
            <Link to="/donate"><Heart className="h-3.5 w-3.5" fill="currentColor" /> Donate Now</Link>
          </Button>
        </div>
      </div>
      <Toaster richColors position="top-center" />
    </div>
  );
}

function Logo({ showTagline = false }: { showTagline?: boolean }) {
  return <BrandLogo showTagline={showTagline} />;
}

function Nav() {
  return (
    <header className="sticky top-0 z-40 border-b border-border/60 bg-background/80 backdrop-blur-xl">
      <div className="container mx-auto flex h-16 items-center justify-between px-4">
        <Logo />
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-muted-foreground">
          <a href="#how" className="hover:text-foreground">How it works</a>
          <a href="#features" className="hover:text-foreground">Features</a>
          <Link to="/institution" className="hover:text-foreground">For Institutions</Link>
          <Link to="/reports" className="hover:text-foreground">Newsroom</Link>
          <Link to="/faq" className="hover:text-foreground">FAQ</Link>
          <Link to="/contact" className="hover:text-foreground">Contact</Link>
        </nav>
        <div className="flex items-center gap-2">
          <Button asChild variant="ghost" className="hidden lg:inline-flex">
            <Link to="/donor">Become a Donor</Link>
          </Button>
          <Button asChild variant="outline" className="hidden md:inline-flex">
            <Link to="/hospital">Request for Blood</Link>
          </Button>
          <Button asChild variant="hero" className="hidden sm:inline-flex">
            <Link to="/donate"><Heart className="h-4 w-4" fill="currentColor" /> Donate Now</Link>
          </Button>
          <MobileNav />
        </div>
      </div>
    </header>
  );
}

function Section({ id, eyebrow, title, kicker, children, className = "" }: {
  id?: string; eyebrow?: string; title?: ReactNode; kicker?: ReactNode; children: ReactNode; className?: string;
}) {
  return (
    <section id={id} className={`py-20 sm:py-28 ${className}`}>
      <div className="container mx-auto px-4">
        {(eyebrow || title || kicker) && (
          <div className="mx-auto max-w-3xl text-center mb-14">
            {eyebrow && <Badge variant="secondary" className="mb-4 rounded-full bg-accent text-accent-foreground border-0 px-3 py-1">{eyebrow}</Badge>}
            {title && <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold tracking-tight">{title}</h2>}
            {kicker && <p className="mt-5 text-lg text-muted-foreground">{kicker}</p>}
          </div>
        )}
        {children}
      </div>
    </section>
  );
}

function Hero() {
  return (
    <section className="gradient-hero relative overflow-hidden">
      <div className="container mx-auto px-4 pt-16 pb-20 sm:pt-24 sm:pb-28 lg:pt-28">
        <div className="grid lg:grid-cols-2 gap-14 items-center">
          <div>
            <Badge variant="secondary" className="rounded-full bg-accent text-accent-foreground border-0 px-3 py-1 mb-6">
              <Sparkles className="h-3.5 w-3.5 mr-1.5" /> Real-time blood access network
            </Badge>
            <h1 className="text-4xl sm:text-5xl md:text-6xl font-bold tracking-tight leading-[1.05]">
              Blood exists. Donors exist.{" "}
              <span className="text-gradient-brand">The system just needs to connect.</span>
            </h1>
            <p className="mt-6 text-lg text-muted-foreground max-w-xl">
              DonorMatch.ng helps hospitals find nearby compatible donors in real time using AI,
              geofencing, SMS, USSD, and app alerts.
            </p>
            <div className="mt-8 grid max-w-xl grid-cols-1 gap-3 sm:grid-cols-2">
              <Button asChild variant="outline" size="lg" className="w-full px-5">
                <Link to="/hospital">
                  <Droplet className="h-4 w-4 text-primary" fill="currentColor" /> Request for Blood
                </Link>
              </Button>
              <Button asChild variant="hero" size="lg" className="w-full px-5">
                <Link to="/donate">
                  <Heart className="h-4 w-4" fill="currentColor" /> Donate Now — Save a Life
                </Link>
              </Button>
              <Button asChild variant="soft" size="lg" className="w-full border border-primary/20 px-5 font-semibold">
                <Link to="/donor">
                  <HandHeart className="h-4 w-4 text-primary" /> Become a Donor
                </Link>
              </Button>
              <Button asChild variant="navy" size="lg" className="w-full px-5">
                <Link to="/partner">
                  <Building2 className="h-4 w-4" /> Partner With Us
                </Link>
              </Button>
            </div>
            <p className="mt-3 text-xs font-medium text-muted-foreground">
              1 whole-blood donation takes ~45 minutes and can help save up to 3 lives.{" "}
              <Link to="/track" className="font-semibold text-primary underline-offset-2 hover:underline">
                Track a blood request →
              </Link>
            </p>
            <div className="mt-10 flex flex-wrap gap-6 text-sm text-muted-foreground">
              <div className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-primary" /> HIPAA-style privacy</div>
              <div className="flex items-center gap-2"><Clock className="h-4 w-4 text-primary" /> Sub-minute matching</div>
              <div className="flex items-center gap-2"><MapPin className="h-4 w-4 text-primary" /> Geofenced alerts</div>
            </div>
          </div>

          <div className="relative">
            <div className="absolute -inset-6 bg-gradient-to-tr from-primary/20 via-transparent to-accent-blue/20 blur-3xl rounded-[3rem]" aria-hidden />
            <div className="relative rounded-3xl border border-border bg-card shadow-card overflow-hidden">
              <img
                src={heroMap}
                alt="Hospital connected to nearby blood donor pins on a map"
                width={1280} height={1024}
                className="w-full h-auto"
              />
              <div className="absolute top-4 left-4 rounded-2xl bg-card/95 backdrop-blur border border-border px-4 py-3 shadow-card">
                <div className="text-xs text-muted-foreground">Active request</div>
                <div className="font-semibold text-sm flex items-center gap-2"><Droplet className="h-4 w-4 text-primary" fill="currentColor" /> O- · 2 units · Critical</div>
              </div>
              <div className="absolute bottom-4 right-4 rounded-2xl bg-card/95 backdrop-blur border border-border px-4 py-3 shadow-card">
                <div className="text-xs text-muted-foreground">Matched donors</div>
                <div className="font-semibold text-sm flex items-center gap-2"><Users className="h-4 w-4 text-accent-blue" /> 12 within 4 km</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function Problem() {
  const items = [
    { icon: Clock, title: "Hours lost in emergencies", desc: "Families spend hours searching for blood when minutes matter." },
    { icon: ClipboardList, title: "Manual hospital workflows", desc: "Hospitals rely on phone calls and paper records to coordinate." },
    { icon: Heart, title: "Donors never see impact", desc: "Donors give blood but rarely know whose life it saved." },
  ];
  return (
    <Section
      id="problem"
      eyebrow="The problem"
      title={<>Nigeria's blood access problem is not only supply. <span className="text-primary">It is coordination.</span></>}
    >
      <div className="grid md:grid-cols-3 gap-6">
        {items.map((it) => (
          <Card key={it.title} className="rounded-2xl border-border shadow-card">
            <CardContent className="p-7">
              <div className="h-12 w-12 rounded-xl bg-accent grid place-items-center text-primary mb-5">
                <it.icon className="h-6 w-6" />
              </div>
              <h3 className="font-semibold text-lg">{it.title}</h3>
              <p className="mt-2 text-muted-foreground text-sm leading-relaxed">{it.desc}</p>
            </CardContent>
          </Card>
        ))}
      </div>
      <p className="mt-10 text-center text-base text-muted-foreground max-w-2xl mx-auto">
        Blood may be available, but without real-time access, lives are still lost.
      </p>
    </Section>
  );
}

function Solution() {
  const points = [
    { icon: Hospital, t: "Hospitals log requests", d: "Blood type, urgency, location, units." },
    { icon: Bot, t: "AI matches donors", d: "Compatibility, distance, availability." },
    { icon: BellRing, t: "Donors get alerts", d: "App, SMS, or USSD — instantly." },
    { icon: Gauge, t: "Hospitals track inventory", d: "Live requests and stock levels." },
    { icon: Heart, t: "Donors feel impact", d: "Gratitude messages after a life is saved." },
  ];
  return (
    <Section
      eyebrow="The solution"
      title={<>DonorMatch.ng is a <span className="text-gradient-brand">real-time blood access network.</span></>}
      className="bg-secondary/50"
    >
      <div className="grid md:grid-cols-2 lg:grid-cols-5 gap-5">
        {points.map((p, i) => (
          <Card key={p.t} className="rounded-2xl border-border shadow-card">
            <CardContent className="p-6">
              <div className="text-xs font-semibold text-muted-foreground mb-3">0{i + 1}</div>
              <p.icon className="h-7 w-7 text-primary mb-3" />
              <h4 className="font-semibold">{p.t}</h4>
              <p className="mt-1.5 text-sm text-muted-foreground">{p.d}</p>
            </CardContent>
          </Card>
        ))}
      </div>
    </Section>
  );
}

function HowItWorks() {
  const steps = [
    { icon: Hospital, t: "Hospital logs request", d: "Enter blood type, urgency, location, and quantity needed." },
    { icon: Bot, t: "AI matching", d: "We check donor blood type, distance, availability, and history." },
    { icon: MapPin, t: "Geofenced alert", d: "Nearby compatible donors get urgent alerts via app, SMS, or USSD." },
    { icon: UserCheck, t: "Donor accepts", d: "Donor confirms availability and receives directions." },
    { icon: ShieldCheck, t: "Hospital verifies", d: "Hospital confirms arrival, screening, and successful donation." },
    { icon: Heart, t: "Impact loop", d: "Donor receives a gratitude message: 'Your B+ helped save a mother in childbirth.'" },
  ];
  return (
    <Section id="how" eyebrow="How it works" title="Six steps from request to impact.">
      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
        {steps.map((s, i) => (
          <Card key={s.t} className="rounded-2xl border-border shadow-card relative overflow-hidden">
            <CardContent className="p-7">
              <div className="absolute top-6 right-6 text-5xl font-bold text-accent">{i + 1}</div>
              <div className="h-12 w-12 rounded-xl bg-gradient-to-br from-primary to-primary-glow grid place-items-center text-primary-foreground shadow-soft mb-5">
                <s.icon className="h-6 w-6" />
              </div>
              <h3 className="font-semibold text-lg">{s.t}</h3>
              <p className="mt-2 text-muted-foreground text-sm leading-relaxed">{s.d}</p>
            </CardContent>
          </Card>
        ))}
      </div>
    </Section>
  );
}

function UserFlows() {
  const flows = {
    hospital: [
      "Sign up / log in", "Verify hospital account", "Create blood request",
      "View matched donors", "Contact or alert donors", "Confirm donation",
      "Update inventory", "Send impact notification",
    ],
    donor: [
      "Sign up with phone number", "Add blood type, location, availability, last donation date",
      "Receive nearby emergency alerts", "Accept or decline request",
      "Navigate to hospital", "Donate after verification",
      "Receive impact message", "Earn recognition badge or reward",
    ],
    admin: [
      "Approve hospitals", "Monitor blood requests", "View donor activity",
      "Track hospital inventory", "Manage emergency alerts",
      "Generate reports", "Manage partnerships and campaigns",
    ],
  };
  const FlowList = ({ items, color }: { items: string[]; color: string }) => (
    <ol className="space-y-3">
      {items.map((s, i) => (
        <li key={s} className="flex items-start gap-3 rounded-xl border border-border bg-card p-4 shadow-card">
          <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-bold text-white ${color}`}>{i + 1}</span>
          <span className="text-sm text-foreground/90 pt-0.5">{s}</span>
        </li>
      ))}
    </ol>
  );

  return (
    <Section eyebrow="User flows" title="Built for hospitals, donors, and admins." className="bg-secondary/50">
      <Tabs defaultValue="hospital" className="max-w-4xl mx-auto">
        <TabsList className="grid w-full grid-cols-3 h-auto rounded-2xl bg-card border border-border p-1.5">
          <TabsTrigger value="hospital" className="rounded-xl py-2.5"><Hospital className="h-4 w-4 mr-2" />Hospital</TabsTrigger>
          <TabsTrigger value="donor" className="rounded-xl py-2.5"><HandHeart className="h-4 w-4 mr-2" />Donor</TabsTrigger>
          <TabsTrigger value="admin" className="rounded-xl py-2.5"><ShieldCheck className="h-4 w-4 mr-2" />Admin</TabsTrigger>
        </TabsList>
        <TabsContent value="hospital" className="mt-8"><FlowList items={flows.hospital} color="bg-primary" /></TabsContent>
        <TabsContent value="donor" className="mt-8"><FlowList items={flows.donor} color="bg-accent-blue" /></TabsContent>
        <TabsContent value="admin" className="mt-8"><FlowList items={flows.admin} color="bg-foreground" /></TabsContent>
      </Tabs>
    </Section>
  );
}

function ImpactLoop() {
  const messages = [
    "Your O+ donation helped support an emergency surgery.",
    "Your blood helped save a mother during childbirth.",
    "Because of you, a patient had another chance.",
  ];
  return (
    <Section eyebrow="Impact loop" title="The feature that brings donors back.">
      <div className="grid lg:grid-cols-2 gap-12 items-center max-w-6xl mx-auto">
        <div>
          <p className="text-lg text-muted-foreground leading-relaxed">
            Most donors never know what happened after they donated. DonorMatch.ng closes that
            emotional gap by sending safe, privacy-protected impact messages when a donation
            contributes to care.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <div className="inline-flex items-center gap-2 rounded-full bg-accent text-accent-foreground px-4 py-2 text-sm font-medium">
              <ShieldCheck className="h-4 w-4" /> No patient identity is shared.
            </div>
            <Button asChild variant="hero" size="sm">
              <Link to="/donate">Book My Donation →</Link>
            </Button>
          </div>
        </div>
        <div className="space-y-4">
          {messages.map((m, i) => (
            <div key={m} className="flex items-start gap-3 animate-in fade-in slide-in-from-bottom-2" style={{ animationDelay: `${i * 100}ms` }}>
              <div className="h-10 w-10 rounded-full bg-gradient-to-br from-primary to-primary-glow grid place-items-center text-primary-foreground shrink-0 shadow-soft">
                <Heart className="h-5 w-5" fill="currentColor" />
              </div>
              <div className="rounded-2xl rounded-tl-sm bg-card border border-border px-5 py-4 shadow-card">
                <div className="text-xs text-muted-foreground mb-1">DonorMatch.ng</div>
                <p className="text-foreground">{m}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </Section>
  );
}

function Features() {
  const features = [
    { icon: Bot, t: "AI donor matching" }, { icon: MapPin, t: "Geofencing" },
    { icon: MessageSquare, t: "SMS & USSD access" }, { icon: Hospital, t: "Hospital dashboard" },
    { icon: Droplet, t: "Blood inventory tracking" }, { icon: Heart, t: "Impact notifications" },
    { icon: AlertTriangle, t: "Emergency alerts" }, { icon: Gift, t: "Donor rewards & badges" },
    { icon: HandHeart, t: "Partnership campaigns" }, { icon: TrendingUp, t: "Real-time analytics" },
  ];
  return (
    <Section id="features" eyebrow="Features" title="Everything you need to coordinate blood at scale." className="bg-secondary/50">
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
        {features.map((f) => (
          <Card key={f.t} className="rounded-2xl border-border shadow-card hover:shadow-soft transition-shadow">
            <CardContent className="p-5 flex flex-col items-start gap-3">
              <div className="h-10 w-10 rounded-xl bg-accent grid place-items-center text-primary"><f.icon className="h-5 w-5" /></div>
              <div className="font-semibold text-sm">{f.t}</div>
            </CardContent>
          </Card>
        ))}
      </div>
    </Section>
  );
}

function StatRow({ label, value, accent }: { label: string; value: string; accent?: string }) {
  return (
    <div className="flex items-center justify-between py-2.5 border-b border-border/60 last:border-0">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className={`text-sm font-semibold ${accent ?? ""}`}>{value}</span>
    </div>
  );
}

function DashboardPreview() {
  return (
    <Section id="dashboard" eyebrow="Dashboard preview" title="Live coordination, beautifully visualized.">
      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
        <Card className="rounded-2xl border-border shadow-card">
          <CardContent className="p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="font-semibold flex items-center gap-2"><Hospital className="h-4 w-4 text-primary" /> Hospital Dashboard</div>
              <Badge variant="secondary" className="bg-accent text-primary border-0">Live</Badge>
            </div>
            <StatRow label="Active requests" value="7" accent="text-primary" />
            <StatRow label="Matched donors" value="42" />
            <StatRow label="Blood type needed" value="O- · A+" />
            <StatRow label="Inventory level" value="68%" />
            <StatRow label="Avg. response time" value="3m 12s" />
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-border shadow-card overflow-hidden">
          <CardContent className="p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="font-semibold flex items-center gap-2"><Phone className="h-4 w-4 text-accent-blue" /> Donor App</div>
              <Badge className="bg-primary text-primary-foreground border-0 animate-pulse">Emergency</Badge>
            </div>
            <div className="rounded-xl bg-gradient-to-br from-primary to-primary-glow text-primary-foreground p-4 mb-4 shadow-soft">
              <div className="text-xs opacity-90">Urgent request near you</div>
              <div className="font-bold text-lg mt-0.5">O+ needed · 2.3 km away</div>
              <div className="text-xs opacity-90 mt-1">Lagos University Teaching Hospital</div>
            </div>
            <Button variant="hero" className="w-full mb-3"><Navigation className="h-4 w-4" /> Accept & Navigate</Button>
            <div className="text-xs text-muted-foreground mb-2">Recent impact</div>
            <div className="flex items-start gap-2 text-xs bg-accent rounded-lg p-3">
              <Heart className="h-4 w-4 text-primary shrink-0 mt-0.5" fill="currentColor" />
              <span>Your last donation helped save a child during surgery.</span>
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-border shadow-card">
          <CardContent className="p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="font-semibold flex items-center gap-2"><Activity className="h-4 w-4 text-accent-blue" /> Admin Dashboard</div>
              <Badge variant="secondary" className="bg-secondary text-muted-foreground border-0">Today</Badge>
            </div>
            <StatRow label="Total donors" value="12,480" />
            <StatRow label="Verified hospitals" value="86" />
            <StatRow label="Open requests" value="23" accent="text-primary" />
            <StatRow label="Successful donations" value="1,204" />
            <StatRow label="Avg. response time" value="4m 08s" />
          </CardContent>
        </Card>
      </div>
    </Section>
  );
}

function BusinessModel() {
  const items = [
    { icon: Hospital, t: "Hospitals", d: "Monthly subscription for donor network, dashboard, and inventory tracking." },
    { icon: ShieldCheck, t: "Public Sector", d: "Partnerships with blood agencies, state health ministries, and hospitals." },
    { icon: Gift, t: "Corporate Sponsors", d: "Sponsor donor rewards: airtime, discounts, and insurance perks." },
    { icon: HandHeart, t: "Blood Drive Partnerships", d: "Onboard verified donors from hospital-led and community drives." },
  ];
  return (
    <Section eyebrow="Business model" title="A sustainable model for blood access infrastructure." className="bg-secondary/50">
      <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
        {items.map((it) => (
          <Card key={it.t} className="rounded-2xl border-border shadow-card h-full">
            <CardContent className="p-7">
              <div className="h-12 w-12 rounded-xl bg-accent-blue text-accent-blue-foreground grid place-items-center mb-5">
                <it.icon className="h-6 w-6" />
              </div>
              <h3 className="font-semibold text-lg">{it.t}</h3>
              <p className="mt-2 text-sm text-muted-foreground leading-relaxed">{it.d}</p>
            </CardContent>
          </Card>
        ))}
      </div>
    </Section>
  );
}


function CTA() {
  return (
    <section className="py-20 sm:py-28">
      <div className="container mx-auto px-4">
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-primary to-primary-glow p-10 sm:p-16 text-primary-foreground shadow-soft">
          <div className="absolute inset-0 opacity-20" style={{ backgroundImage: "radial-gradient(circle at 20% 20%, white 1px, transparent 1px), radial-gradient(circle at 80% 60%, white 1px, transparent 1px)", backgroundSize: "40px 40px" }} aria-hidden />
          <div className="relative max-w-3xl">
            <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold tracking-tight">
              Join us in making blood access faster, safer, and more human.
            </h2>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild size="lg" variant="outline" className="bg-transparent text-primary-foreground border-primary-foreground/40 hover:bg-primary-foreground/10 hover:text-primary-foreground">
                <Link to="/hospital"><Droplet className="h-4 w-4" fill="currentColor" /> Request for Blood</Link>
              </Button>
              <Button asChild size="lg" className="bg-background text-primary hover:bg-background/90">
                <Link to="/donate"><Heart className="h-4 w-4" fill="currentColor" /> Donate Now — Save a Life</Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="bg-primary-foreground/15 text-primary-foreground border-primary-foreground/30 hover:bg-primary-foreground/25 hover:text-primary-foreground">
                <Link to="/donor"><HandHeart className="h-4 w-4" /> Become a Donor</Link>
              </Button>
              <Button asChild size="lg" variant="navy">
                <Link to="/partner">Partner With Us <Send className="h-4 w-4" /></Link>
              </Button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="border-t border-border bg-secondary/30">
      <div className="container mx-auto px-4 py-14 grid gap-10 md:grid-cols-4">
        <div>
          <Logo showTagline />
          <p className="mt-4 text-sm text-muted-foreground max-w-xs">
            Revolutionizing Blood Security through Geofencing and Donor Gratitude.
          </p>
        </div>
        <div>
          <div className="font-semibold mb-3">Get started</div>
          <ul className="text-sm text-muted-foreground space-y-2">
            <li><Link to="/donate" className="hover:text-foreground">Donate Now</Link></li>
            <li><Link to="/hospital" className="hover:text-foreground">Request Blood</Link></li>
            <li><Link to="/donor" className="hover:text-foreground">Become a Donor</Link></li>
            <li><Link to="/institution" className="hover:text-foreground">For Institutions</Link></li>
            <li><Link to="/partner" className="hover:text-foreground">Partner With Us</Link></li>
          </ul>
        </div>
        <div>
          <div className="font-semibold mb-3">Explore</div>
          <ul className="text-sm text-muted-foreground space-y-2">
            <li><Link to="/reports" className="hover:text-foreground">Newsroom</Link></li>
            <li><Link to="/faq" className="hover:text-foreground">FAQ</Link></li>
            <li><a href="#how" className="hover:text-foreground">How it works</a></li>
            <li><a href="#features" className="hover:text-foreground">Features</a></li>
          </ul>
        </div>
        <div>
          <div className="font-semibold mb-3">Contact</div>
          <ul className="text-sm text-muted-foreground space-y-2">
            <li><Link to="/contact" className="hover:text-foreground">Contact us</Link></li>
            <li>Email: <a className="hover:text-foreground" href="mailto:hello@donormatch.ng">hello@donormatch.ng</a></li>
            <li>Social: <a className="hover:text-foreground" href="#">@DonorMatchNG</a></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-border py-6">
        <div className="container mx-auto flex flex-col items-center justify-between gap-3 px-4 text-xs text-muted-foreground sm:flex-row">
          <p>© {new Date().getFullYear()} DonorMatch.ng — All rights reserved.</p>
          <nav className="flex items-center gap-5">
            <Link to="/privacy" className="hover:text-foreground">Privacy</Link>
            <Link to="/terms" className="hover:text-foreground">Terms</Link>
            <Link to="/contact" className="hover:text-foreground">Contact</Link>
          </nav>
        </div>
      </div>
    </footer>
  );
}
