"use client";

import { CircleCheck, CircleMinus, CircleX, Clock } from "lucide-react";
import { useState } from "react";
import { useRefresh, useServerData } from "@/components/account/queries";
import { ActionButton, Message, Panel } from "@/components/account/ui";
import { postJson } from "@/lib/api";
import { readProblemText } from "@/lib/problems";
import type { Health, HealthCheck, HealthNumber, Problem, StoppedPayment } from "@/lib/problems";

const timeFormat = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Kolkata",
});
const formatTime = (time: string) => timeFormat.format(new Date(time));

const stateLooks = {
  good: { Icon: CircleCheck, word: "Works", color: "text-primary" },
  bad: { Icon: CircleX, word: "Problem", color: "text-brand-red-dark" },
  off: { Icon: CircleMinus, word: "Not in use", color: "text-body" },
  waiting: { Icon: Clock, word: "Not yet", color: "text-body" },
};

function ExactReason({ text }: { text: string }) {
  return (
    <p className="mt-2 rounded-[7px] bg-card-gray px-3 py-2 text-[13px]/[20px] text-ink">
      Exact reason: <code className="wrap-anywhere select-all">{text}</code>
    </p>
  );
}

function CheckLine({ name, state, text, detail }: HealthCheck) {
  const { Icon, word, color } = stateLooks[state];
  return (
    <li className="flex gap-3 py-3 text-sm/[22px]">
      <Icon aria-hidden className={`mt-0.5 size-5 shrink-0 ${color}`} />
      <div className="min-w-0">
        <p className="font-semibold text-ink">
          {name}: <span className={color}>{word}</span>
        </p>
        <p className="text-body">{text}</p>
        {detail && <ExactReason text={detail} />}
      </div>
    </li>
  );
}

type ProblemLineProps = {
  problem: Problem;
  isBusy: boolean;
  onSolve: (id: string) => void;
  onReturned: (id: string) => void;
};

/** Asks first, because the website never sends this fee back afterwards. */
function ReturnedButton({ isBusy, onConfirm }: { isBusy: boolean; onConfirm: () => void }) {
  const [isAsking, setIsAsking] = useState(false);
  if (!isAsking) {
    return (
      <ActionButton look="plain" disabled={isBusy} onClick={() => setIsAsking(true)}>
        Returned by bank transfer
      </ActionButton>
    );
  }
  return (
    <div className="w-full rounded-[10px] border border-line bg-card p-4">
      <p role="alert" className="font-medium text-ink">
        Did the person get the full fee back? The website will not try to return it again.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <ActionButton autoFocus disabled={isBusy} onClick={onConfirm}>
          Yes, it is returned
        </ActionButton>
        <ActionButton look="plain" onClick={() => setIsAsking(false)}>
          Cancel
        </ActionButton>
      </div>
    </div>
  );
}

function ProblemLine({ problem, isBusy, onSolve, onReturned }: ProblemLineProps) {
  const { id, kind, detail, count, firstAt, lastAt, solvedAt, solvedBy } = problem;
  const { title, meaning, action, isUrgent } = readProblemText(kind);
  const times = count === 1 ? `Once, ${formatTime(lastAt)}` : `${count} times, last ${formatTime(lastAt)}, first ${formatTime(firstAt)}`;
  return (
    <li className="py-4 text-sm/[22px]">
      <p className="font-semibold text-ink">
        {isUrgent && !solvedAt && <span className="text-brand-red-dark">Urgent: </span>}
        {title}
      </p>
      <p className="text-body">{times}</p>
      {solvedAt && (
        <p className="text-body">
          Solved {formatTime(solvedAt)}
          {solvedBy && ` by ${solvedBy}`}
        </p>
      )}
      {!solvedAt && (
        <>
          <p className="mt-2 text-body">{meaning}</p>
          <p className="mt-1 text-ink">
            <span className="font-semibold">What to do:</span> {action}
          </p>
        </>
      )}
      <ExactReason text={detail} />
      {!solvedAt && (
        <div className="mt-3 flex flex-wrap gap-2">
          {kind === "refund-failed" && <ReturnedButton isBusy={isBusy} onConfirm={() => onReturned(id)} />}
          <ActionButton
            look="plain"
            disabled={isBusy}
            aria-label={`Mark as solved: ${title}`}
            onClick={() => onSolve(id)}
          >
            Mark as solved
          </ActionButton>
        </div>
      )}
    </li>
  );
}

function Numbers({ numbers }: { numbers: HealthNumber[] }) {
  return (
    <dl className="grid grid-cols-2 gap-x-5 gap-y-4 md:grid-cols-3 lg:grid-cols-4">
      {numbers.map(({ label, value }) => (
        <div key={label} className="flex flex-col-reverse justify-end border-t border-line pt-3">
          <dt className="text-[13px]/[18px] text-body">{label}</dt>
          <dd className="font-heading text-lg/[26px] font-bold tabular-nums text-ink">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function StoppedPayments({ payments }: { payments: StoppedPayment[] }) {
  return (
    <Panel
      title="Payments not finished"
      note="Members who pressed Pay in the last 30 days and have not paid. They can press Pay again at any time."
    >
      <ul className="divide-y divide-line">
        {payments.map(({ id, memberId, amount, openedAt, reason }) => (
          <li key={id} className="py-3 text-sm/[22px]">
            <p className="font-semibold text-ink">
              {memberId}, ₹{amount / 100}
            </p>
            <p className="text-body">{formatTime(openedAt)}</p>
            <p className="text-ink">{reason ?? "The member closed the payment window, or has not finished yet."}</p>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

/** Everything an admin needs to see whether the website works, and why something did not. */
export function HealthPanel() {
  const { data, error: loadError } = useServerData<Health>("/api/health", { isAlwaysFresh: true });
  const refresh = useRefresh();
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState("");
  const [published, setPublished] = useState({ text: "", isError: false });

  async function checkAgain() {
    setIsBusy(true);
    await refresh();
    setIsBusy(false);
  }
  async function settle(path: string, id: string) {
    setIsBusy(true);
    const result = await postJson(path, { id });
    setError(result.error ?? "");
    await checkAgain();
  }

  async function publishAgain() {
    setIsBusy(true);
    const result = await postJson("/api/health/publish");
    setPublished({
      text: result.error ?? "All public pages are written again. Visitors see them within a minute.",
      isError: Boolean(result.error),
    });
    await checkAgain();
  }

  if (loadError) return <Message text={loadError} isError />;
  if (!data) return <p className="text-sm text-body">Checking the website...</p>;

  // The server sends the urgent ones first.
  const open = data.problems?.filter(({ solvedAt }) => !solvedAt) ?? [];
  const solved = data.problems?.filter(({ solvedAt }) => solvedAt) ?? [];
  const hiddenCount = data.problems ? (data.openProblems ?? 0) - open.length : 0;
  const isGood = open.length === 0 && data.checks.every(({ state }) => state !== "bad");
  const renderProblem = (problem: Problem) => (
    <ProblemLine
      key={problem.id}
      problem={problem}
      isBusy={isBusy}
      onSolve={(id) => settle("/api/health/solve", id)}
      onReturned={(id) => settle("/api/health/returned", id)}
    />
  );
  return (
    <div className="grid gap-6">
      <Panel
        title={isGood ? "Everything works" : "Something needs attention"}
        note="These parts were tested just now."
      >
        <ul className="divide-y divide-line">
          {data.checks.map((check) => (
            <CheckLine key={check.name} {...check} />
          ))}
        </ul>
        <div className="mt-4 mb-2 flex flex-wrap gap-3">
          <ActionButton look="plain" disabled={isBusy} onClick={checkAgain}>
            {isBusy ? "Checking..." : "Check again"}
          </ActionButton>
          <ActionButton look="plain" disabled={isBusy} onClick={publishAgain}>
            Publish everything again
          </ActionButton>
        </div>
        <Message {...published} />
      </Panel>
      <Panel title="Problems" note="Every error on the website, with its exact reason. The same error is counted, not repeated.">
        {error && <Message text={error} isError />}
        {!data.problems && <p className="text-sm text-body">The list could not be read. The reason is above.</p>}
        {data.problems && open.length === 0 && <p className="text-sm text-body">No open problems.</p>}
        {hiddenCount > 0 && (
          <p className="text-sm text-body">
            Showing {open.length} of {data.openProblems} open problems, urgent ones first. Solve some to see the rest.
          </p>
        )}
        <ul className="divide-y divide-line">{open.map(renderProblem)}</ul>
        {solved.length > 0 && (
          <details className="mt-4 border-t border-line pt-3">
            <summary className="cursor-pointer py-2 text-sm font-semibold text-primary">Solved ({solved.length})</summary>
            <ul className="divide-y divide-line">{solved.map(renderProblem)}</ul>
          </details>
        )}
      </Panel>
      {data.stoppedPayments && data.stoppedPayments.length > 0 && <StoppedPayments payments={data.stoppedPayments} />}
      {data.numbers && (
        <Panel title="Numbers">
          <Numbers numbers={data.numbers} />
        </Panel>
      )}
    </div>
  );
}
