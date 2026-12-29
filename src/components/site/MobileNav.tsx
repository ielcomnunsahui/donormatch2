import { useState } from "react";
import { Link } from "react-router-dom";
import { Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BrandLogo } from "@/components/site/BrandLogo";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";

export const primaryLinks = [
  { to: "/donate", label: "Donate Now (Book a Visit)" },
  { to: "/hospital", label: "Request Blood" },
  { to: "/institution", label: "For Institutions" },
  { to: "/donor", label: "For Donors" },
  { to: "/donor/dashboard", label: "Donor Dashboard" },
  { to: "/ambassador", label: "Ambassadors" },
  { to: "/track", label: "Track Request" },
  { to: "/partner", label: "Partner" },
  { to: "/reports", label: "Newsroom" },
  { to: "/faq", label: "FAQ" },
  { to: "/contact", label: "Contact" },
];

export const legalLinks = [
  { to: "/privacy", label: "Privacy" },
  { to: "/terms", label: "Terms" },
];

export function MobileNav() {
  const [open, setOpen] = useState(false);
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" className="md:hidden" aria-label="Open menu">
          <Menu className="h-5 w-5" />
        </Button>
      </SheetTrigger>
      <SheetContent side="right" className="w-72">
        <SheetHeader className="text-left">
          <SheetTitle className="font-display">
            <BrandLogo size="sm" onClick={() => setOpen(false)} />
          </SheetTitle>
        </SheetHeader>
        <nav className="mt-6 flex flex-col gap-1 text-sm font-medium">
          {primaryLinks.map((l) => (
            <Link
              key={l.to}
              to={l.to}
              onClick={() => setOpen(false)}
              className="rounded-lg px-3 py-2.5 text-foreground hover:bg-accent"
            >
              {l.label}
            </Link>
          ))}
          <div className="my-3 border-t border-border" />
          {legalLinks.map((l) => (
            <Link
              key={l.to}
              to={l.to}
              onClick={() => setOpen(false)}
              className="rounded-lg px-3 py-2 text-xs text-muted-foreground hover:bg-accent"
            >
              {l.label}
            </Link>
          ))}
        </nav>
      </SheetContent>
    </Sheet>
  );
}
