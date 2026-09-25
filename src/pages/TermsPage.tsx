import { PageShell } from "@/components/site/SiteHeader";

const SECTIONS: { h: string; p: string[] }[] = [
  {
    h: "1. About these terms",
    p: [
      "These Terms and Conditions govern your use of DonorMatch.ng, a real-time blood access and donor coordination platform operating in Nigeria. By creating a request, registering as a donor, or registering a health facility, you accept these terms.",
    ],
  },
  {
    h: "2. What we do and do not do",
    p: [
      "DonorMatch.ng is a coordination and matching service. We connect blood requests to nearby willing, compatible donors and to registered facilities.",
      "We are not a hospital, blood bank, or medical provider. We do not collect, test, store, transport or transfuse blood, and we do not provide medical advice. All screening, testing and transfusion is carried out by the licensed facility handling the donation.",
    ],
  },
  {
    h: "3. Eligibility",
    p: [
      "You must be at least 18 years old to register as a donor or to submit a request. Facilities must be legally registered and licensed to operate in Nigeria and must provide accurate registration details.",
    ],
  },
  {
    h: "4. Individual request fee",
    p: [
      "Individuals and families pay a service fee of ₦10,000 per blood request. This fee covers matching, donor alerting and coordination only. It is not payment for blood, and it does not guarantee that a compatible donor will be found or that a donation will take place.",
    ],
  },
  {
    h: "5. Facility subscriptions",
    p: [
      "Registered hospitals, clinics and other institutions receive a one-month free trial after registration and onboarding. After the trial, continued access is billed monthly in advance on the package chosen: DonorMatch Essential (15 donor mobilisations) ₦100,000, DonorMatch Plus (25) ₦150,000, DonorMatch Priority (40) ₦200,000 or DonorMatch Institutional (60) ₦300,000 per month.",
      "A donor mobilisation is one emergency alert run on your behalf. When the monthly allowance is used up, further alerts require an upgrade. Access may be suspended if a subscription is unpaid.",
    ],
  },
  {
    h: "6. Refunds",
    p: [
      "Because coordination work begins immediately, request fees are generally non-refundable. Where a request fails entirely due to a fault on our side, contact hello@donormatch.ng and we will review the case in good faith.",
    ],
  },
  {
    h: "7. No sale of blood",
    p: [
      "Blood donation on DonorMatch.ng is voluntary and unpaid. Buying or selling blood through the platform is strictly prohibited and will result in permanent removal.",
    ],
  },
  {
    h: "8. Your responsibilities",
    p: [
      "You agree to provide accurate information, to use the platform only for genuine blood needs, and not to misuse donor contact details, send spam, harass donors or attempt to disrupt the service.",
    ],
  },
  {
    h: "9. Availability and liability",
    p: [
      "We work to keep the service running at all times but cannot guarantee uninterrupted availability, delivery of every SMS or USSD alert, or that a donor will respond. To the fullest extent permitted by Nigerian law, DonorMatch.ng is not liable for indirect or consequential loss arising from use of the platform or from any clinical decision made by a facility or donor.",
    ],
  },
  {
    h: "10. Changes and governing law",
    p: [
      "We may update these terms and will publish the updated version on this page. These terms are governed by the laws of the Federal Republic of Nigeria.",
      "Questions: hello@donormatch.ng",
    ],
  },
];

export default function TermsPage() {
  return (
    <PageShell>
      <section className="container mx-auto max-w-3xl px-4 py-16">
        <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight">Terms and Conditions</h1>
        <p className="mt-2 text-sm text-muted-foreground">Last updated {new Date().toLocaleDateString()}</p>
        <div className="mt-10 space-y-8">
          {SECTIONS.map((s) => (
            <div key={s.h}>
              <h2 className="text-lg font-semibold">{s.h}</h2>
              {s.p.map((t) => (
                <p key={t} className="mt-2 text-sm leading-relaxed text-muted-foreground">{t}</p>
              ))}
            </div>
          ))}
        </div>
      </section>
    </PageShell>
  );
}
