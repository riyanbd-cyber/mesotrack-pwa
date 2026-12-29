"use client";

import { useState } from "react";
import Link from "next/link";
import { CARD, PRIMARY, SECONDARY } from "@/components/ui";
import { PROGRAMS } from "@/data/programs";
import { saveGoal, suggestProgram, type Answers } from "@/lib/starter";

const QUESTIONS = [
  {
    key: "goal",
    title: "What's your goal?",
    options: [["cut", "Lose fat"], ["bulk", "Build muscle"], ["maintain", "Stay fit"]],
  },
  {
    key: "days",
    title: "How many days a week can you train?",
    options: [[3, "2 or 3 days"], [4, "4 days"], [6, "5 or 6 days"]],
  },
  {
    key: "experience",
    title: "How long have you been lifting?",
    options: [["new", "I'm new to it"], ["some", "Up to two years"], ["lots", "More than two years"]],
  },
] as const;

/** First visit: three questions, then a ready-made program that fits. */
export default function Welcome({ onPick, onClose }: { onPick: (programId: string) => Promise<boolean>; onClose: () => void }) {
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Answers>({});
  const [chosen, setChosen] = useState<string | null>(null);
  const [status, setStatus] = useState<"" | "adding" | "failed" | "added">("");

  if (status === "added") {
    return (
      <>
        <h1 className="text-3xl font-bold tracking-tight">Your plan is ready</h1>
        <p className="mb-8 mt-2 text-muted">Next, get your daily calories and meals. It takes a minute, and you can do it later.</p>
        <div className="flex flex-col gap-3">
          <Link href="/app/diet" onClick={onClose} className={PRIMARY}>Set up my diet</Link>
          <button type="button" onClick={onClose} className={SECONDARY}>Go to today</button>
        </div>
      </>
    );
  }

  const question = QUESTIONS[step];
  if (question) {
    return (
      <>
        <p className="text-sm text-muted">{step === 0 ? "Welcome! Three quick questions." : `Question ${step + 1} of ${QUESTIONS.length}`}</p>
        <h1 className="mb-6 mt-2 text-3xl font-bold tracking-tight">{question.title}</h1>
        <div className="flex flex-col gap-3">
          {question.options.map(([value, label]) => (
            <button
              key={value}
              type="button"
              onClick={() => {
                if (question.key === "goal") saveGoal(value as NonNullable<Answers["goal"]>);
                setAnswers({ ...answers, [question.key]: value });
                setStep(step + 1);
              }}
              className={`${CARD} cursor-pointer text-left text-base font-semibold hover:bg-field`}
            >
              {label}
            </button>
          ))}
        </div>
        <Footer onBack={step > 0 ? () => setStep(step - 1) : undefined} onClose={onClose} />
      </>
    );
  }

  const suggested = suggestProgram(answers);
  const pick = chosen ?? suggested;
  async function use() {
    setStatus("adding");
    setStatus((await onPick(pick)) ? "added" : "failed");
  }
  return (
    <>
      <h1 className="text-3xl font-bold tracking-tight">Here&apos;s a plan for you</h1>
      <p className="mb-6 mt-2 text-muted">We picked the one that fits your answers. You can change any part of it later.</p>
      <div role="group" aria-label="Programs" className="flex flex-col gap-3">
        {[...PROGRAMS].sort((a, b) => Number(b.id === suggested) - Number(a.id === suggested)).map((p) => (
          <button
            key={p.id}
            type="button"
            aria-pressed={p.id === pick}
            disabled={status === "adding"}
            onClick={() => setChosen(p.id)}
            className={`cursor-pointer rounded-2xl border p-5 text-left ${
              p.id === pick ? "border-accent bg-accent/10" : "border-transparent bg-panel hover:bg-field"
            }`}
          >
            <span className="flex items-baseline justify-between gap-3">
              <span className="font-semibold">{p.name}</span>
              {p.id === suggested && <span className="text-xs font-medium text-accent">Best match</span>}
            </span>
            <span className="mt-0.5 block text-xs text-muted">{p.level}</span>
            <span className="mt-1 block text-sm text-muted">{p.text}</span>
          </button>
        ))}
      </div>
      <button type="button" disabled={status === "adding"} onClick={() => void use()} className={`${PRIMARY} mt-6 w-full`}>
        {status === "adding" ? "Adding..." : "Use this plan"}
      </button>
      {status === "failed" && <p role="alert" className="mt-3 text-sm text-rose-300">Couldn&apos;t add the plan. Check your connection and try again.</p>}
      {status !== "adding" && <Footer onBack={() => setStep(step - 1)} onClose={onClose} />}
    </>
  );
}

function Footer({ onBack, onClose }: { onBack?: () => void; onClose: () => void }) {
  return (
    <div className="mt-6 flex justify-between text-sm text-muted">
      {onBack ? <button type="button" onClick={onBack} className="cursor-pointer py-2 hover:text-fg">‹ Back</button> : <span />}
      <button type="button" onClick={onClose} className="cursor-pointer py-2 hover:text-fg">I&apos;ll build my own</button>
    </div>
  );
}
