import { LegalPage, LEGAL_CONTACT } from "@/components/legal-page";

export const metadata = { title: "Privacy Policy · Actionbox" };

export default function Privacy() {
  return (
    <LegalPage
      title="Privacy Policy"
      intro="Actionbox reads the apps you connect so it can find the things you need to act on. This page explains what we read, what we keep, who helps us process it, and how to delete it. We do not sell your data and we do not use it for advertising."
    >
      <h2>What we collect</h2>
      <ul>
        <li><strong>Your account:</strong> your name, email address and password. Passwords are stored hashed by our sign-in provider; we never see them in plain text.</li>
        <li><strong>Content from the apps you connect:</strong> when you connect Gmail, GitHub, Google Calendar or another app, Actionbox reads recent emails, issues, pull requests and calendar invites to find action items. Only the apps you connect are read, and only while they stay connected.</li>
        <li><strong>What Actionbox keeps from that content:</strong> the action items it finds (a title, a short summary, the source app, links and ids back to the original), the cards generated for them, and the status you give them (done, snoozed, dismissed).</li>
        <li><strong>An activity log:</strong> a record of each action you take through Actionbox (for example &ldquo;sent a reply&rdquo; or &ldquo;accepted an invite&rdquo;), with message bodies and other content removed.</li>
        <li><strong>Voice input:</strong> if you dictate a command, the audio is streamed for transcription and is not stored.</li>
        <li><strong>Technical data:</strong> a sign-in session cookie, your theme choice and similar settings stored in your browser, and standard server logs (such as request times and errors).</li>
      </ul>

      <h2>How we use it</h2>
      <ul>
        <li>To find action items, show them as cards, draft replies, answer your questions about your apps, and carry out the actions you confirm.</li>
        <li>To keep the service secure and working, and to fix problems.</li>
        <li>Actionbox never sends an email, approves a pull request, answers an invite or takes any other outbound action without your confirmation.</li>
      </ul>

      <h2>AI processing</h2>
      <p>
        To classify items, write drafts and build cards, Actionbox sends the relevant content to AI models: Amazon Bedrock (run by Amazon Web Services) and the
        OpenUI gateway by Thesys, which may route the request to a model provider such as Google. Content from your apps is treated as data, not instructions.
        We do not use your content to train AI models, and we choose providers whose terms do not allow them to train on it.
      </p>

      <h2>Google user data</h2>
      <p>
        Actionbox&apos;s use and transfer of information received from Google APIs adheres to the{" "}
        <a href="https://developers.google.com/terms/api-services-user-data-policy" rel="noopener noreferrer">Google API Services User Data Policy</a>, including the Limited
        Use requirements. We use Gmail and Google Calendar data only to provide the features you see in Actionbox. We do not sell it, use it for advertising, or let
        people read it, except with your permission, for security, to comply with the law, or as part of the automated processing described here.
      </p>

      <h2>Who processes data for us</h2>
      <ul>
        <li><strong>Amazon Web Services</strong> (United States): hosting, database, sign-in, Amazon Bedrock and Amazon Transcribe.</li>
        <li><strong>Composio</strong>: connects your apps. Composio holds the access tokens for your connections and makes the API calls to Gmail, GitHub, Google Calendar and other apps on our behalf.</li>
        <li><strong>Thesys (OpenUI)</strong> and the model providers it uses: card generation and drafts.</li>
        <li><strong>Paddle</strong> (Paddle.com Market Ltd), our reseller and Merchant of Record: checkout, payments, invoices and sales tax for paid plans. Paddle receives your email, country and payment details; we never see or store card numbers.</li>
      </ul>
      <p>Each of them processes data only to provide their service to us.</p>

      <h2>How long we keep it</h2>
      <ul>
        <li>Action items, cards and the activity log stay while your account exists. Cached cards expire on their own.</li>
        <li>When you disconnect an app, Actionbox stops reading it.</li>
        <li>When you delete your account, we delete your account, connections, action items, cards and activity log within 30 days, except what the law requires us to keep (such as payment records).</li>
      </ul>

      <h2>Your choices and rights</h2>
      <ul>
        <li>Disconnect any app at any time from the Connections page.</li>
        <li>You can also revoke access from the app itself, for example in your Google Account under Security, then Third-party connections.</li>
        <li>Ask us for a copy of your data, to correct it, or to delete your account by emailing <a href={`mailto:${LEGAL_CONTACT}`}>{LEGAL_CONTACT}</a>. We answer within 30 days.</li>
        <li>Depending on where you live (for example the EU, UK, California or India), you may have further rights under local law. Contact us to use them.</li>
      </ul>

      <h2>Security</h2>
      <p>
        Data is encrypted in transit (HTTPS) and at rest. Each user&apos;s rows are protected by row-level security in the database, secrets are kept out of the browser,
        and every action the AI suggests is checked against a fixed list before it can run.
      </p>

      <h2>Children</h2>
      <p>Actionbox is a work tool and is not meant for anyone under 16. We do not knowingly collect data from children.</p>

      <h2>Changes</h2>
      <p>If we change this policy in a way that matters, we will update the date above and tell signed-in users in the app or by email before the change takes effect.</p>
    </LegalPage>
  );
}
