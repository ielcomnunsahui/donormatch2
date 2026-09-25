import { PageShell } from "@/components/site/SiteHeader";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";

const FAQS = [
  {
    q: "What does DonorMatch.ng do?",
    a: "We are a real-time blood access network. Hospitals log a blood request, our matching engine finds nearby compatible donors, and those donors are alerted through the app, SMS and USSD.",
  },
  {
    q: "How much does it cost to request blood?",
    a: "Individuals and families pay a ₦10,000 service fee per request, which covers matching, alerting and coordination. Registered hospitals and clinics request blood under their monthly package instead.",
  },
  {
    q: "How does hospital registration work?",
    a: "Register your facility, we email you a proposal document and arrange a meeting, then you get a one-month free trial. After the trial you choose a package: Essential (15 donor mobilisations) ₦100,000/month, Plus (25) ₦150,000/month, Priority (40) ₦200,000/month or Institutional (60) ₦300,000/month.",
  },
  {
    q: "Is donating through DonorMatch.ng safe?",
    a: "Yes. All donations happen inside verified hospitals and blood banks using their own screening and safety procedures. We only handle the matching and communication.",
  },
  {
    q: "Do donors get paid?",
    a: "No. Donation is voluntary. Donors receive impact notifications, badges and rewards from our partner sponsors instead of payment for blood.",
  },
  {
    q: "What is an impact notification?",
    a: "After your donation is used, you receive a privacy-protected message such as: “Your B+ donation helped save a mother during childbirth.” No patient identity is ever shared.",
  },
  {
    q: "How is my personal data used?",
    a: "We use your blood type, location and availability only to match you with nearby requests. See our Privacy Policy for full details.",
  },
  {
    q: "How often can I donate?",
    a: "Most healthy adults can donate whole blood every three months. We use your last donation date so you are only alerted when you are eligible.",
  },
];

export default function FaqPage() {
  return (
    <PageShell>
      <section className="container mx-auto max-w-3xl px-4 py-16">
        <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight">Frequently asked questions</h1>
        <p className="mt-3 text-muted-foreground">Everything hospitals, donors and families usually ask us.</p>
        <Accordion type="single" collapsible className="mt-8">
          {FAQS.map((f) => (
            <AccordionItem key={f.q} value={f.q}>
              <AccordionTrigger className="text-left">{f.q}</AccordionTrigger>
              <AccordionContent className="text-muted-foreground leading-relaxed">{f.a}</AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "FAQPage",
              mainEntity: FAQS.map((f) => ({
                "@type": "Question",
                name: f.q,
                acceptedAnswer: { "@type": "Answer", text: f.a },
              })),
            }),
          }}
        />
      </section>
    </PageShell>
  );
}
