import { PageShell } from "@/components/site/SiteHeader";

const SECTIONS: { h: string; p: string[] }[] = [
  {
    h: "1. Who we are",
    p: [
      "DonorMatch.ng operates a blood access and donor matching platform in Nigeria. This policy explains what personal data we collect, why we collect it, and the rights you have under the Nigeria Data Protection Act.",
    ],
  },
  {
    h: "2. Information we collect",
    p: [
      "Donors: full name, phone number, blood type, state and local area, availability, last donation date and consent record.",
      "Donation Appointments: full name, phone number, email, optional sex, blood group, general donation history window, preferred blood bank, date/time preference, optional location coordinates used solely for distance display, optional notes, and explicit consent record.",
      "Requesters: hospital or requester name, contact person, phone number, location, blood type needed, units and urgency.",
      "Facilities: institution name and type, contact person, email, phone, location and subscription status.",
      "Payments: reference, amount, status and payer contact. Card details are handled by our payment provider and never stored by us.",
    ],
  },
  {
    h: "3. Why we use it",
    p: [
      "To match blood requests with nearby compatible donors, to send alerts by app notification, SMS or USSD, to verify facilities, to process request fees and subscriptions, to send impact notifications, and to produce anonymous statistics about response times and coverage.",
    ],
  },
  {
    h: "4. Impact notifications and patient privacy",
    p: [
      "Impact messages tell a donor how their donation helped, for example “Your B+ donation helped save a mother during childbirth.” We never share the patient's name, photograph, hospital record or any detail that could identify them.",
    ],
  },
  {
    h: "5. Who we share data with",
    p: [
      "We share only the minimum needed: a matched donor's contact details with the requesting facility, donation appointment booking details with the selected partner blood bank for visit coordination, and request details with the donors being alerted. We also use trusted service providers for hosting, messaging and payments. We do not sell your personal data.",
    ],
  },
  {
    h: "6. Consent and withdrawal",
    p: [
      "Donors join by explicit consent and can withdraw at any time by emailing hello@donormatch.ng or replying STOP to an alert. Withdrawal stops all future alerts.",
    ],
  },
  {
    h: "7. Retention and security",
    p: [
      "We keep data only as long as needed for the purposes above or as required by law. Data is stored on access-controlled infrastructure with encryption in transit, and access is limited to authorised staff.",
    ],
  },
  {
    h: "8. Your rights",
    p: [
      "You may request a copy of your data, correction of inaccurate data, deletion of your record, or restriction of its use. Write to hello@donormatch.ng and we will respond within 30 days.",
    ],
  },
  {
    h: "9. Cookies",
    p: [
      "We use only essential cookies and local storage needed to keep you signed in and to remember basic preferences. We do not run advertising trackers.",
    ],
  },
  {
    h: "10. Changes",
    p: [
      "We will publish any update to this policy on this page and change the date below. Contact: hello@donormatch.ng",
    ],
  },
];

export default function PrivacyPage() {
  return (
    <PageShell>
      <section className="container mx-auto max-w-3xl px-4 py-16">
        <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight">Privacy Policy</h1>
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
