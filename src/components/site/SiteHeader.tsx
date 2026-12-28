import { Link } from "react-router-dom";
import { Droplet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MobileNav } from "@/components/site/MobileNav";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-border/60 bg-background/80 backdrop-blur-xl">
      <div className="container mx-auto flex h-16 items-center justify-between px-4">
        <Link to="/" className="flex items-center gap-2">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-primary to-primary-glow text-primary-foreground shadow-soft">
            <Droplet className="h-5 w-5" fill="currentColor" />
          </span>
          <span className="font-display text-lg font-bold tracking-tight">
            DonorMatch<span className="text-primary">.ng</span>
          </span>
        </Link>
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-muted-foreground">
          <Link to="/hospital" className="hover:text-foreground">Request Blood</Link>
          <Link to="/institution" className="hover:text-foreground">For Institutions</Link>
          <Link to="/donor" className="hover:text-foreground">For Donors</Link>
          <Link to="/ambassador" className="hover:text-foreground">Ambassadors</Link>
          <Link to="/track" className="hover:text-foreground">Track Request</Link>
          <Link to="/reports" className="hover:text-foreground">Newsroom</Link>
          <Link to="/faq" className="hover:text-foreground">FAQ</Link>
          <Link to="/contact" className="hover:text-foreground">Contact</Link>
        </nav>
        <div className="flex items-center gap-2">
          <Button asChild variant="hero" className="hidden sm:inline-flex">
            <Link to="/donate">Donate Now</Link>
          </Button>
          <Button asChild variant="outline" className="hidden lg:inline-flex">
            <Link to="/hospital">Request for Blood</Link>
          </Button>
          <MobileNav />
        </div>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t border-border bg-secondary/30 mt-auto">
      <div className="container mx-auto grid gap-4 px-4 py-8 text-center text-xs text-muted-foreground">
        <nav className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
          <Link to="/donate" className="hover:text-foreground">Donate Now</Link>
          <Link to="/ambassador" className="hover:text-foreground">Ambassadors</Link>
          <Link to="/donor/dashboard" className="hover:text-foreground">Donor dashboard</Link>
          <Link to="/track" className="hover:text-foreground">Track request</Link>
          <Link to="/partner" className="hover:text-foreground">Partner</Link>
          <Link to="/reports" className="hover:text-foreground">Newsroom</Link>
          <Link to="/faq" className="hover:text-foreground">FAQ</Link>
          <Link to="/contact" className="hover:text-foreground">Contact</Link>
          <Link to="/privacy" className="hover:text-foreground">Privacy</Link>
          <Link to="/terms" className="hover:text-foreground">Terms</Link>
        </nav>
        <p>© {new Date().getFullYear()} DonorMatch.ng — All rights reserved.</p>
      </div>
    </footer>
  );
}

export function PageShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <SiteHeader />
      <main className="flex-1">{children}</main>
      <SiteFooter />
    </div>
  );
}
