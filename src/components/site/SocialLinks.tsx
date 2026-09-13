import { Twitter, Instagram, Facebook, Linkedin, MessageCircle } from "lucide-react";

export const SOCIALS = [
  { name: "X (Twitter)", handle: "@DonorMatchNG", href: "https://x.com/DonorMatchNG", icon: Twitter },
  { name: "Instagram", handle: "@DonorMatchNG", href: "https://instagram.com/DonorMatchNG", icon: Instagram },
  { name: "Facebook", handle: "DonorMatchNG", href: "https://facebook.com/DonorMatchNG", icon: Facebook },
  { name: "LinkedIn", handle: "DonorMatch.ng", href: "https://www.linkedin.com/company/donormatchng", icon: Linkedin },
  { name: "WhatsApp", handle: "Chat with us", href: "https://wa.me/2348000000000", icon: MessageCircle },
];

export function SocialLinks({ className = "" }: { className?: string }) {
  return (
    <div className={`flex flex-wrap items-center gap-2 ${className}`}>
      {SOCIALS.map((s) => (
        <a
          key={s.name}
          href={s.href}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={s.name}
          title={`${s.name} — ${s.handle}`}
          className="grid h-10 w-10 place-items-center rounded-xl border border-border bg-card text-muted-foreground shadow-soft transition-colors hover:border-primary/40 hover:bg-primary/10 hover:text-primary"
        >
          <s.icon className="h-4 w-4" />
        </a>
      ))}
    </div>
  );
}
