import Link from "next/link";
import { ArrowRight, Bot, CalendarCheck, Cloud, GraduationCap, LineChart, ReceiptText, TrendingUp } from "lucide-react";
import { cn } from "@/lib/utils";

const FEATURES = [
  {
    icon: CalendarCheck,
    title: "A weekly budget that lasts until finals",
    text: "See how much you can spend each week and still end the semester with the cushion you chose."
  },
  {
    icon: LineChart,
    title: "Try a decision before you make it",
    text: "Test a trip, a new bill, or losing a paycheck and get a clear verdict on what it does to your semester."
  },
  {
    icon: Bot,
    title: "A copilot that shows its math",
    text: "Ask money questions in plain English. Every number comes from your plan, not from the AI guessing."
  },
  {
    icon: ReceiptText,
    title: "Spending that updates the plan",
    text: "Log what you actually spend, and your weekly budget adjusts so you always know what's left."
  },
  {
    icon: TrendingUp,
    title: "Learn investing without the risk",
    text: "Compare savings, index funds, and stocks, then practice with real prices and pretend money."
  },
  {
    icon: Cloud,
    title: "Your plan on any device",
    text: "Try it as a guest with no account, or sign up to save your plan and pick it up anywhere."
  }
];

const STEPS = [
  { title: "Answer three quick questions", text: "Rough ranges for your cash, income, and bills. It takes about a minute." },
  { title: "See your semester at a glance", text: "Your safe weekly budget and how much you'll have left when finals end." },
  { title: "Check before you spend", text: "Run a what-if or ask the copilot whenever a big purchase comes up." }
];

function SignInLink({ className, children = "Sign in / Sign up" }: { className?: string; children?: React.ReactNode }) {
  return (
    <Link
      href="/login"
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-md border border-moss bg-moss px-4 text-sm font-semibold text-white transition hover:bg-ink focus:outline-none focus:ring-2 focus:ring-moss/30",
        className
      )}
    >
      {children}
    </Link>
  );
}

/** Public landing page: what SemesterFi does, before the visitor signs in or continues as a guest. */
export default function LandingPage() {
  return (
    <div className="min-h-screen">
      <header className="border-b border-line bg-panel/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-moss text-white">
              <GraduationCap size={20} />
            </span>
            <span className="text-lg font-semibold text-ink">SemesterFi</span>
          </div>
          <SignInLink className="h-10" />
        </div>
      </header>

      <main>
        <section className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-14 sm:px-6 lg:grid-cols-[1.1fr_0.9fr] lg:py-20">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.14em] text-moss">Money planning for college students</p>
            <h1 className="mt-3 text-4xl font-semibold leading-tight text-ink sm:text-5xl">See what you can actually afford this semester.</h1>
            <p className="mt-4 max-w-xl text-lg leading-8 text-muted">
              SemesterFi plans your money from today until finals, around tuition, aid, paychecks, and rent, so you know what&apos;s
              safe to spend each week.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <SignInLink className="h-11 px-5">
                Get started
                <ArrowRight size={16} />
              </SignInLink>
              <p className="text-sm text-muted">Free. No account needed: you can continue as a guest or try the demo.</p>
            </div>
          </div>

          <SamplePreview />
        </section>

        <section className="border-y border-line bg-panel/60">
          <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
            <h2 className="text-2xl font-semibold text-ink">Everything you need for one semester</h2>
            <p className="mt-2 max-w-2xl text-muted">Built around how student money actually works: big bills up front, paychecks that stop, and finals as the finish line.</p>
            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map((feature) => {
                const Icon = feature.icon;
                return (
                  <div key={feature.title} className="rounded-lg border border-line bg-panel p-5 shadow-soft">
                    <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-sage/15 text-moss">
                      <Icon size={20} />
                    </span>
                    <h3 className="mt-4 font-semibold text-ink">{feature.title}</h3>
                    <p className="mt-1 text-sm leading-6 text-muted">{feature.text}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
          <h2 className="text-2xl font-semibold text-ink">How it works</h2>
          <ol className="mt-8 grid gap-6 md:grid-cols-3">
            {STEPS.map((step, index) => (
              <li key={step.title} className="flex gap-4">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-moss text-sm font-semibold text-white">{index + 1}</span>
                <div>
                  <h3 className="font-semibold text-ink">{step.title}</h3>
                  <p className="mt-1 text-sm leading-6 text-muted">{step.text}</p>
                </div>
              </li>
            ))}
          </ol>

          <div className="mt-14 flex flex-col items-start justify-between gap-4 rounded-lg border border-line bg-panel p-6 shadow-soft sm:flex-row sm:items-center">
            <div>
              <h2 className="text-xl font-semibold text-ink">Ready to plan your semester?</h2>
              <p className="mt-1 text-sm text-muted">Sign in to save your plan on any device, or continue as a guest.</p>
            </div>
            <SignInLink className="h-11 px-5" />
          </div>
        </section>
      </main>

      <footer className="border-t border-line">
        <p className="mx-auto max-w-6xl px-4 py-6 text-xs text-muted sm:px-6">Educational planning tool, not professional financial advice.</p>
      </footer>
    </div>
  );
}

/** A static picture of the app using the sample plan's numbers, so visitors see what they'll get. */
function SamplePreview() {
  return (
    <div className="rounded-xl border border-line bg-panel p-5 shadow-soft" aria-label="Example of a semester plan">
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted">Sample plan · Fall semester</p>
        <span className="whitespace-nowrap rounded-full bg-sage/15 px-2.5 py-1 text-xs font-semibold text-moss">On Track</span>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3">
        <div className="rounded-lg bg-paper p-4">
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted">Safe to spend</p>
          <p className="mt-2 text-3xl font-semibold text-ink">$235</p>
          <p className="text-sm text-muted">per week</p>
        </div>
        <div className="rounded-lg bg-paper p-4">
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted">Left at finals</p>
          <p className="mt-2 text-3xl font-semibold text-ink">$3,615</p>
          <p className="text-sm text-muted">goal: $1,000</p>
        </div>
      </div>
      <div className="mt-3 rounded-lg border border-line p-4">
        <p className="text-sm font-semibold text-ink">&ldquo;Can I afford a $500 weekend trip in November?&rdquo;</p>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <span className="whitespace-nowrap rounded-full bg-sage/15 px-2.5 py-1 text-xs font-semibold text-moss">Comfortable</span>
          <p className="text-sm text-muted">Weekly budget goes from $235 to $190, and you still finish with $3,115.</p>
        </div>
      </div>
    </div>
  );
}
