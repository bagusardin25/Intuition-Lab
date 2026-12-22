"use client";

import { useState } from "react";
import { HomeLink } from "@/components/SiteHeader";
import { Button, Card, SampleTag } from "@/components/ui";
import { exportOf, fileName, studyCode } from "@/lib/study/export";
import { count } from "@/lib/text";
import type { Session } from "@/lib/types";

const TrialTag = () => <SampleTag>Trial run, not counted</SampleTag>;

const CONFIRM = [
  "I am 18 or older.",
  "I am not studying or teaching physics, and I have not used this lab before.",
  "I agree to take part, and I know that an AI service reads my sentences.",
];

/**
 * The first screen of the test with real people (/lab?study=1): what happens to the answers, and who can take part.
 * That the lab will guess stays unsaid, as in every session. The text says that something is held back.
 */
export function StudyConsent({ trial, stored, onAgree }: { trial: boolean; stored: number; onAgree: () => void }) {
  return (
    <main className="mx-auto w-full max-w-2xl px-4 pb-10 pt-2 sm:px-6 lg:pt-10">
      <HomeLink />
      {trial && <TrialTag />}
      <h1 id="now" tabIndex={-1} className="mt-2 font-display text-4xl font-extrabold leading-[1.05] tracking-tight focus:outline-none sm:text-5xl">
        Take part in our test
      </h1>
      <p className="mt-3 text-[17px] leading-relaxed text-ink-2">
        We want to know how well this lab can tell how people think about motion. You predict what happens in up to eight short scenes, and say why in one
        sentence. You need no physics. Allow about 20 minutes.
      </p>
      <Card strong className="mt-6 p-4 sm:p-6">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onAgree();
          }}
        >
          <h2 className="font-display text-xl font-bold">Before you start</h2>
          <ul className="mt-3 list-disc space-y-2.5 pl-5 text-[15px] leading-relaxed text-ink-2 [&_strong]:text-ink">
            <li>
              <strong>An AI reads your sentences.</strong> Your reasons and your answers to the coach go to Claude, an AI service by Anthropic, with your pick
              and how sure you were. Leave out names and personal details.
            </li>
            <li>
              <strong>You send us the rest yourself.</strong> It stays in this browser until then. At the end you save one file and send it to the person who
              invited you. It holds your picks, your sentences, the coach&rsquo;s replies, the lab&rsquo;s estimates and the times, under a random code instead of
              your name.
            </li>
            <li>
              <strong>We publish totals only,</strong> on this site and in a competition entry. Give us your code if you want your file deleted.
            </li>
            <li>
              <strong>You can stop at any time.</strong> The lab shows you on the way what else it measures, because knowing it now could change your answers.
            </li>
          </ul>
          <fieldset className="mt-4 border-t border-line pt-2">
            <legend className="sr-only">Please confirm</legend>
            {CONFIRM.map((text) => (
              <label key={text} className="flex min-h-12 cursor-pointer items-center gap-3 py-1.5 leading-snug text-ink">
                <input type="checkbox" required className="size-6 shrink-0 cursor-pointer accent-ink" />
                {text}
              </label>
            ))}
          </fieldset>
          {stored > 0 && <p className="mt-2 text-sm font-semibold text-ink">Starting erases the {count(stored, "prediction")} stored in this browser.</p>}
          <Button type="submit" className="mt-4 w-full">
            Agree and start
          </Button>
        </form>
      </Card>
    </main>
  );
}

/** The last step of that test. Nothing is sent by itself, so the person takes the file out of the browser, in one of two ways. */
export function StudyExport({ session, onSaved }: { session: Session; onSaved: () => void }) {
  const [note, setNote] = useState("");
  const file = () => JSON.stringify(exportOf(session), null, 2);

  const save = () => {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([file()], { type: "application/json" }));
    link.download = fileName(session);
    link.click();
    onSaved();
    setNote(`Look for ${link.download} in your downloads. Not there? Copy it as text and paste it into a message.`);
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(file());
      onSaved();
      setNote("Copied. Paste it into a message to the person who invited you.");
    } catch {
      setNote("Copying did not work. Save the file instead.");
    }
  };

  return (
    <div className="mt-6 max-w-xl border-t border-stage-line pt-5">
      {session.study?.trial && <TrialTag />}
      <p className="mt-2 leading-relaxed">
        One last step: save your file and send it to the person who invited you. Your code is <strong className="font-mono text-you">{studyCode(session)}</strong>.
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <Button variant="flash" onClick={save}>
          Save my file
        </Button>
        <Button variant="ghost" onClick={copy}>
          Copy as text
        </Button>
      </div>
      <p role="status" className="mt-2 text-sm leading-relaxed text-stage-text">
        {note}
      </p>
    </div>
  );
}
