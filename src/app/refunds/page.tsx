import { LegalPage, LEGAL_CONTACT } from "@/components/legal-page";

export const metadata = { title: "Refund Policy · Actionbox" };

export default function Refunds() {
  return (
    <LegalPage
      title="Refund Policy"
      intro="We want you to pay for Actionbox only if it earns its place. This page explains cancelling, refunds and extra-use charges."
    >
      <h2>Free plan</h2>
      <p>The Free plan costs nothing and needs no card. Try it first: it includes the same features as Pro, with a smaller monthly allowance.</p>

      <h2>Cancelling</h2>
      <ul>
        <li>You can cancel Pro or Annual at any time from the billing page in the app.</li>
        <li>Your plan stays active until the end of the period you already paid for, then moves to Free. You are not charged again.</li>
      </ul>

      <h2>14-day refund on your first payment</h2>
      <p>
        If Actionbox isn&apos;t right for you, email us within 14 days of your first payment for Pro or Annual and we will refund that payment in full. This applies once
        per customer.
      </p>

      <h2>Other payments</h2>
      <ul>
        <li><strong>Monthly renewals:</strong> not refunded, but you keep access until the end of that month after cancelling.</li>
        <li><strong>Annual plan after 14 days:</strong> not refunded for the unused months, but you keep access until the end of the year you paid for.</li>
        <li><strong>Extra-use charges</strong> (use beyond your plan&apos;s allowance) are for usage already delivered and are not refunded.</li>
      </ul>

      <h2>Billing mistakes</h2>
      <p>
        If you were charged twice, charged after cancelling, or charged for usage you did not have, email us and we will refund the wrong amount in full, whenever
        you notice it.
      </p>

      <h2>How refunds work</h2>
      <ul>
        <li>Email <a href={`mailto:${LEGAL_CONTACT}`}>{LEGAL_CONTACT}</a> from your account&apos;s email address with the date and amount of the charge.</li>
        <li>We reply within 3 business days. Approved refunds go back to your original payment method, and usually appear within 5 to 10 business days, depending on your bank.</li>
        <li>Nothing here limits refund rights you have under the consumer law where you live.</li>
      </ul>
    </LegalPage>
  );
}
