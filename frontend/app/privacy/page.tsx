import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Privacy & terms · PaperWeave" };

const REPO = "https://github.com/Adarsh619/paperweave";
const UPDATED = "8 December 2026";

// Who receives what. Keep in step with backend/app/agent/llm.py and the hosting setup.
const PROVIDERS = [
  ["Groq", "writes most answers (open-weight models GPT-OSS and Qwen). Groq says it does not train on API data."],
  [
    "Google Gemini",
    "answers when Groq is busy. This runs on Gemini's free tier, where Google may use prompts and answers to improve its products, and human reviewers may read them.",
  ],
  ["arXiv and Semantic Scholar", "receive search keywords when you ask for the latest papers."],
  ["Render and Vercel", "host the API and this site. Like any web host, they keep standard request logs, including IP addresses."],
];

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-10">
      <h2 className="font-serif text-2xl font-semibold tracking-tight">{title}</h2>
      <div className="mt-3 space-y-3 text-sm leading-relaxed text-muted">{children}</div>
    </section>
  );
}

export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="font-serif text-4xl font-semibold tracking-tight">Privacy &amp; terms</h1>
      <p className="mt-2 text-sm text-muted">Last updated {UPDATED}</p>
      <p className="mt-6 text-lg leading-relaxed text-muted">
        PaperWeave is a free research tool with no accounts. This page explains, in plain words, what happens to
        your questions and what you can expect from the answers.
      </p>

      <Section title="You are talking to an AI">
        <p>
          Answers are written by large language models (AI), using papers retrieved from PaperWeave&apos;s library
          and arXiv. No person reviews them before you see them.
        </p>
      </Section>

      <Section title="What happens to your question">
        <ul className="list-disc space-y-2 pl-5">
          <li>
            Your question, and for follow-ups up to your last three questions and answers, is sent to our server and
            then to the AI providers below.
          </li>
          <li>
            <strong className="text-foreground">Please don&apos;t include personal or confidential information.</strong>
          </li>
          <li>
            Answers are cached for up to 7 days so repeated questions are instant. The cache holds the answer and
            the agent&apos;s steps, which can contain words from the question, but not who asked it. It is also wiped
            whenever the server restarts.
          </li>
          <li>
            Your IP address is used only to limit each visitor to 15 new questions an hour. It is held in memory for
            that hour and never written to disk by PaperWeave.
          </li>
          <li>
            Your recent questions are saved only in your own browser (local storage), never on our server. The
            &ldquo;Clear&rdquo; button next to them deletes them.
          </li>
          <li>No accounts, no advertising, no tracking cookies and no analytics.</li>
        </ul>
      </Section>

      <Section title="Who else receives it">
        <dl className="space-y-2">
          {PROVIDERS.map(([name, what]) => (
            <div key={name}>
              <dt className="font-medium text-foreground">{name}</dt>
              <dd>{what}</dd>
            </div>
          ))}
        </dl>
        <p>Their own privacy terms apply to what they receive.</p>
      </Section>

      <Section title="Legal basis and your rights">
        <p>
          PaperWeave is run by Adarsh Pradhan as a personal, non-commercial open-source project, who is responsible
          for the data described on this page.
        </p>
        <ul className="list-disc space-y-2 pl-5">
          <li>
            <strong className="text-foreground">Why we may process your data:</strong> to answer the question you ask,
            and to keep the free service available by limiting abuse (your IP address, for one hour). Both rely on our
            legitimate interests (GDPR Article 6(1)(f)). We don&apos;t sell your data, build profiles, or make
            automated decisions about you.
          </li>
          <li>
            <strong className="text-foreground">Transfers outside your country:</strong> Groq, Google, Render and
            Vercel may process your question or IP address in the United States, under the safeguards for
            international transfers set out in their own terms.
          </li>
          <li>
            <strong className="text-foreground">Your rights:</strong> you can ask to access, correct or delete your
            data, or object to how it&apos;s used. In practice there is usually nothing linked to you: there are no
            accounts, cached answers hold no visitor data, and IP addresses are forgotten after an hour. Your recent
            questions live only in your browser, and the &ldquo;Clear&rdquo; button deletes them.
          </li>
          <li>
            <strong className="text-foreground">Complaints:</strong> you can also complain to the data protection
            authority in your country.
          </li>
        </ul>
      </Section>

      <Section title="Using the answers">
        <ul className="list-disc space-y-2 pl-5">
          <li>
            Answers can be wrong, incomplete or out of date. Every claim cites a paper so you can check it; rely on
            the papers, not the summary.
          </li>
          <li>
            PaperWeave is for research and learning. It does not give medical, legal, financial or other
            professional advice, and its answers must not be used as such.
          </li>
          <li>
            Papers, titles and abstracts belong to their authors. PaperWeave links to the originals on arXiv and
            summarises them; read and cite the original papers.
          </li>
          <li>Don&apos;t use PaperWeave to break the law, harm others, or overload the service.</li>
          <li>PaperWeave is intended for people aged 18 and over.</li>
          <li>
            It is provided free and &ldquo;as is&rdquo;, without warranties, and may change or go offline at any time.
          </li>
        </ul>
      </Section>

      <Section title="Questions">
        <p>
          PaperWeave is an open-source personal project. For questions about this page or a request about your
          data, open an issue on{" "}
          <a href={REPO} className="text-accent underline" target="_blank" rel="noreferrer">
            GitHub
          </a>
          . GitHub issues are public, so don&apos;t include personal details: say what you need and we&apos;ll
          arrange a private reply. See also{" "}
          <Link href="/about" className="text-accent underline">
            About
          </Link>{" "}
          for the project&apos;s limits.
        </p>
      </Section>
    </div>
  );
}
