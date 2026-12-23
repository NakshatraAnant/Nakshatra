import { useQuery } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { Notice } from '../components/ui/feedback';
import { get } from '../lib/api';

/** Public pages that the Android app and its store listing link to. Readable without an account. */
interface Contacts { support: { email: string | null; safetyEmail: string | null; grievanceOfficer: string | null } }

function Page({ title, children }: { title: string; children: ReactNode }) {
  return (
    <article className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="font-display text-4xl text-fg">{title}</h1>
      <p className="mt-2 text-sm text-fg-3">Nakshatra, for adults aged 18 and over · Last updated 23 December 2026</p>
      <Notice tone="warning" className="mt-6">This describes how Nakshatra works today. A lawyer must review it before public launch.</Notice>
      <div className="mt-8 space-y-4 text-fg-2 [&_a]:text-accent [&_a]:underline [&_h2]:mt-8 [&_h2]:font-display [&_h2]:text-2xl [&_h2]:text-fg [&_li]:ml-5 [&_li]:list-disc [&_ol_li]:list-decimal">{children}</div>
    </article>
  );
}

/** Never invents an address: until one is set on the server, the page says so. */
function Contact({ kind }: { kind: 'support' | 'safety' }) {
  const q = useQuery({ queryKey: ['mobile-config'], queryFn: () => get<Contacts>('mobile/config') });
  const c = q.data?.support;
  const email = kind === 'safety' ? c?.safetyEmail : c?.email;
  if (!q.data) return null;
  return (
    <>
      {email ? <p>Write to <a href={`mailto:${email}`}>{email}</a>.</p> : <p>An email address will be published here before launch.</p>}
      {c?.grievanceOfficer ? <p>Grievance officer: {c.grievanceOfficer}</p> : <p>The grievance officer’s name and contact will be published here before launch.</p>}
    </>
  );
}

export function Guidelines() {
  return (
    <Page title="Community rules">
      <p>Nakshatra is for friends to talk, play and get to know each other. These rules apply to every post, comment, profile, circle, game line, quiz and voice note.</p>
      <h2>Not allowed</h2>
      <ul>
        <li>Anything that sexualises or endangers a child. See our <Link to="/child-safety">child safety standard</Link>.</li>
        <li>Harassment, threats, bullying or hate about caste, religion, gender, sexuality, disability, region or language.</li>
        <li>Sexual content, or pressure for it.</li>
        <li>Sharing someone’s private information, photos or secrets without their agreement.</li>
        <li>Encouraging violence, self-harm or anything illegal.</li>
        <li>Scams, spam, fake accounts, and pretending to be someone else.</li>
        <li>Using Nakshatra if you are under 18.</li>
      </ul>
      <h2>Pen names</h2>
      <p>A pen name lets you speak without the spotlight. It does not lift these rules. Members see only the pen name; our moderation tools act on the account behind it.</p>
      <h2>Report or block</h2>
      <p>Tap the three dots on any content, then Report. You can block anyone from the same menu. Blocking works at once, and the other person is not told. The person you report is never told who reported them.</p>
      <h2>What happens next</h2>
      <p>A person reads every report. We aim to look at child safety, under-age, self-harm and scam reports within 24 hours, and at everything else within 72 hours. We may hide content, warn, or suspend an account.</p>
      <h2>Appeals</h2>
      <p>If we acted on your content or account and you think it was wrong, open Settings, then Appeals. A person looks again.</p>
      <h2>Contact</h2>
      <Contact kind="support" />
    </Page>
  );
}

export function ChildSafety() {
  return (
    <Page title="Child safety standard">
      <p>Nakshatra is only for people aged 18 and over. We have no tolerance for child sexual abuse and exploitation, including child sexual abuse material, grooming, sextortion, trafficking, and content that sexualises a minor in any form, including drawings and text.</p>
      <h2>What we do</h2>
      <ul>
        <li>Everyone confirms they are 18 or over before they can create an account. We suspend accounts that belong to someone younger.</li>
        <li>Every post, comment, profile, circle, game line, quiz and voice note can be reported inside the app, with “Child safety” and “Under 18” among the reasons.</li>
        <li>These reports go to the top of the queue. We aim to look at them within 24 hours.</li>
        <li>When we find child sexual abuse material we remove it, suspend the account, keep what the law requires as evidence, and report it to the authorities, including through India’s National Cyber Crime Reporting Portal.</li>
        <li>We follow the child-safety laws that apply to us and cooperate with lawful requests.</li>
      </ul>
      <h2>If a child is in danger now</h2>
      <p>Contact the police or your local emergency number first. In India you can also report online at <a href="https://cybercrime.gov.in" rel="noreferrer noopener">cybercrime.gov.in</a>.</p>
      <h2>Child safety contact</h2>
      <p>This contact answers questions about our practices, including from app stores and authorities.</p>
      <Contact kind="safety" />
    </Page>
  );
}

export function DeleteAccount() {
  return (
    <Page title="Delete your account">
      <h2>In the app</h2>
      <ol><li>Open Nakshatra and tap your picture.</li><li>Open Settings, then “Your data, and deleting your account”.</li><li>Tap “Delete account” and enter your password.</li></ol>
      <h2>Without the app</h2>
      <p><Link to="/signin?next=/settings/data">Sign in on this website</Link>, open Settings, then Data, and choose “Delete account”. Forgot your password? <Link to="/forgot-password">Reset it first</Link>.</p>
      <p>If you cannot sign in at all, write to us from the email address of the account. We will confirm that it is yours before deleting anything.</p>
      <Contact kind="support" />
      <h2>What is deleted, straight away</h2>
      <ul>
        <li>Your name, handle, picture, email address, password and phone registrations.</li>
        <li>Your archetype and answers, journal, birth details, charts, prompt answers, follows and notifications.</li>
        <li>Your photos and voice notes. The text of your posts, comments and messages is blanked.</li>
        <li>Circles that you own are archived. Share links stop working.</li>
      </ul>
      <h2>What is kept</h2>
      <ul>
        <li>Security records and moderation decisions, without your name, to keep others safe.</li>
        <li>Records of payments made on the website, if there are any, because the law requires them.</li>
        <li>Backups, until they are overwritten.</li>
      </ul>
      <h2>Delete some data and keep the account</h2>
      <p>You can delete single posts, comments, journal pages and your birth details at any time without deleting the account.</p>
    </Page>
  );
}
