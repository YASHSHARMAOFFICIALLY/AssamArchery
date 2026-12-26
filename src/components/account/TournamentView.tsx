"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { ConfirmButton } from "@/components/account/ConfirmButton";
import { useDebounced, useRefresh, useServerData } from "@/components/account/queries";
import { ResultsForm } from "@/components/account/ResultsForm";
import { ActionButton, Message, Panel } from "@/components/account/ui";
import { FormField } from "@/components/ui/FormField";
import { postJson } from "@/lib/api";
import { downloadCsv } from "@/lib/csv";
import { describeResult } from "@/lib/results";
import type { SavedResult } from "@/lib/results";
import { roleLabels } from "@/lib/roles";
import { transportFields } from "@/lib/tournaments";
import type { Candidate, Entry, TournamentDetail, Transport } from "@/lib/tournaments";
import { formatDate } from "@/lib/utils";

const describe = ({ memberId, role, category, gender, district }: Candidate) => {
  return [memberId, roleLabels[role], category, gender, district].filter(Boolean).join(", ");
};

type AddEntriesProps = { tournamentId: string; isBusy: boolean; onAdd: (member: Candidate) => void };

/** Finds approved members who can still be entered. */
function AddEntries({ tournamentId, isBusy, onAdd }: AddEntriesProps) {
  const [search, setSearch] = useState("");
  const query = new URLSearchParams({ id: tournamentId, search: useDebounced(search) });
  const path = `/api/tournament/candidates?${query}`;
  const { data, error } = useServerData<{ candidates: Candidate[] }>(path, { keepsPrevious: true });
  const candidates = data?.candidates ?? [];

  return (
    <Panel title="Add entries" note="Approved members who fit this tournament. Search to find more.">
      <input
        type="search"
        aria-label="Search members to enter"
        placeholder="Name or member ID"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        className="h-11 w-full max-w-md rounded-lg border border-line bg-card px-3 text-base text-ink md:text-sm"
      />
      {error && <Message text={error} isError />}
      {data && !error && candidates.length === 0 && <p className="mt-3 text-sm text-body">Nobody found.</p>}
      <ul className="mt-2 divide-y divide-line">
        {candidates.map((member) => (
          <li key={member.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm/[22px]">
            <div className="min-w-0">
              <p className="font-semibold wrap-anywhere text-ink">{member.fullName}</p>
              <p className="text-body">{describe(member)}</p>
            </div>
            <ActionButton
              look="plain"
              disabled={isBusy}
              aria-label={`Enter ${member.fullName}`}
              onClick={() => onAdd(member)}
            >
              Enter
            </ActionButton>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

type TransportFormProps = { tournamentId: string; saved?: Transport };

function TransportForm({ tournamentId, saved }: TransportFormProps) {
  const [message, setMessage] = useState({ text: "", isError: false });

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const answers = Object.fromEntries(new FormData(event.currentTarget));
    const { error } = await postJson("/api/transport", { ...answers, tournamentId });
    setMessage({ text: error ?? "Travel details saved.", isError: Boolean(error) });
  }
  return (
    <Panel title="Travel" note="Tell the organisers how your team arrives and leaves.">
      <form method="post" onSubmit={handleSubmit}>
        <div className="grid items-start gap-4 md:grid-cols-3">
          {transportFields.map((field) => (
            <FormField key={field.name} field={field} value={saved?.answers[field.name]} />
          ))}
        </div>
        <ActionButton type="submit" className="mt-4">
          Save travel details
        </ActionButton>
        <Message {...message} />
      </form>
    </Panel>
  );
}

function TransportList({ transport }: { transport: Transport[] }) {
  return (
    <Panel title="Travel">
      {transport.length === 0 && <p className="text-sm text-body">No district has sent travel details yet.</p>}
      <ul className="divide-y divide-line">
        {transport.map(({ district, answers }) => (
          <li key={district} className="py-3 text-sm/[22px] text-body">
            <p className="font-semibold text-ink">{district}</p>
            {transportFields
              .filter(({ name }) => answers[name])
              .map(({ name, label }) => (
                <p key={name}>
                  {label}: {answers[name]}
                </p>
              ))}
          </li>
        ))}
      </ul>
    </Panel>
  );
}

const summaryColumns: [string, (entry: Entry) => boolean][] = [
  ["Archers, men", ({ role, gender }) => role === "archer" && gender === "Male"],
  ["Archers, women", ({ role, gender }) => role === "archer" && gender === "Female"],
  ["Archers, other", ({ role, gender }) => role === "archer" && gender !== "Male" && gender !== "Female"],
  ["Coaches and officials", ({ role }) => role !== "archer"],
  ["Total", () => true],
];

/** How many people each district sends. */
function EntrySummary({ entries }: { entries: Entry[] }) {
  const districts = [...new Set(entries.map(({ district }) => district ?? "No district"))].sort();
  const rows = [
    ...districts.map((name) => ({ name, items: entries.filter(({ district }) => (district ?? "No district") === name) })),
    { name: "All districts", items: entries },
  ];
  return (
    <Panel title="Summary">
      <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Entries by district">
        <table className="w-full min-w-[640px] text-left text-sm/[20px] text-body">
          <thead className="bg-card-gray text-primary">
            <tr>
              {["District", ...summaryColumns.map(([name]) => name)].map((name) => (
                <th key={name} scope="col" className="p-3 font-semibold">
                  {name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(({ name, items }) => (
              <tr key={name} className="border-b border-line last:font-semibold last:text-ink">
                <th scope="row" className="p-3 font-medium text-ink">{name}</th>
                {summaryColumns.map(([column, matches]) => (
                  <td key={column} className="p-3 tabular-nums">
                    {items.filter(matches).length}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}

function downloadEntries({ tournament, entries }: TournamentDetail) {
  const head = [
    "District", "Role", "Category", "Gender", "Name", "Member ID", "NSRS ID", "AAI ID", "Date of birth",
    "Phone", "Membership", "Place", "Score",
  ];
  const rows = entries.map((entry) => {
    const { district, role, category, gender, fullName, memberId, nsrsId, aaiId, dob, phone, status } = entry;
    const person = [district, roleLabels[role], category, gender, fullName, memberId, nsrsId, aaiId, dob, phone];
    return [...person, status, entry.place, entry.score].map((cell) => String(cell ?? ""));
  });
  downloadCsv(`${tournament.name} entries`, [head, ...rows]);
}

function downloadTransport({ tournament, transport }: TournamentDetail) {
  const head = ["District", ...transportFields.map(({ label }) => label)];
  const rows = transport.map(({ district, answers }) => {
    return [district, ...transportFields.map(({ name }) => String(answers[name] ?? ""))];
  });
  downloadCsv(`${tournament.name} travel`, [head, ...rows]);
}

type TournamentViewProps = { id: string; isAdmin: boolean; onClose: () => void };

/** One tournament with its entries and travel details. */
export function TournamentView({ id, isAdmin, onClose }: TournamentViewProps) {
  const { data: detail, error: loadError } = useServerData<TournamentDetail>(
    `/api/tournament?id=${id}`,
    { isAlwaysFresh: true },
  );
  const refresh = useRefresh();
  const [message, setMessage] = useState({ text: "", isError: false });
  const [isBusy, setIsBusy] = useState(false);

  async function send(path: string, body: object, success: string) {
    setIsBusy(true);
    const { error, warning } = await postJson(path, body);
    if (!error) await refresh();
    setIsBusy(false);
    setMessage({ text: error ?? warning ?? success, isError: Boolean(error) });
    return !error;
  }

  const addEntry = (member: Candidate) => {
    return send("/api/entries", { tournamentId: id, memberId: member.id }, `${member.fullName} is entered.`);
  };
  const removeEntry = ({ entryId, fullName }: Entry) => {
    return send("/api/entries/remove", { entryId }, `${fullName} is no longer entered.`);
  };

  const saveResults = (results: SavedResult[]) => {
    return send("/api/results", { tournamentId: id, results }, "Results saved.");
  };
  const publishResults = (isPublic: boolean) => {
    const success = isPublic ? "The results are on the website." : "The results are no longer on the website.";
    return send("/api/results/public", { tournamentId: id, isPublic }, success);
  };

  const { tournament, entries = [], transport = [] } = detail ?? {};
  const archers = entries.filter(({ role }) => role === "archer");
  return (
    <div className="grid gap-6">
      <Panel title={tournament?.name ?? "Tournament"}>
        {tournament && (
          <p className="text-sm/[22px] text-body">
            {formatDate(tournament.startDate)} to {formatDate(tournament.endDate)}, {tournament.venue}. Entries{" "}
            {tournament.isOpen ? "close after" : "closed on"} {formatDate(tournament.entryDeadline)}. Up to{" "}
            {tournament.maxArchers} per district in each category and gender.
          </p>
        )}
        <div className="mt-4 flex flex-wrap gap-2">
          <ActionButton look="plain" onClick={onClose}>
            Back to tournaments
          </ActionButton>
          {detail && entries.length > 0 && (
            <ActionButton look="plain" onClick={() => downloadEntries(detail)}>
              Download entries
            </ActionButton>
          )}
          {detail && transport.length > 0 && (
            <ActionButton look="plain" onClick={() => downloadTransport(detail)}>
              Download travel
            </ActionButton>
          )}
        </div>
        <Message text={loadError || message.text} isError={Boolean(loadError) || message.isError} />
        <h3 className="font-heading text-base font-semibold text-primary">{entries.length} entered</h3>
        <ul className="divide-y divide-line">
          {entries.map((entry) => (
            <li key={entry.entryId} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm/[22px]">
              <div className="min-w-0">
                <p className="font-semibold wrap-anywhere text-ink">{entry.fullName}</p>
                <p className="text-body">{describe(entry)}</p>
                <p className="font-semibold text-primary">{describeResult(entry)}</p>
                {entry.status !== "active" && (
                  <p className="font-semibold text-brand-red-dark">Membership is no longer active</p>
                )}
              </div>
              {(isAdmin || tournament?.isOpen) && (
                <ConfirmButton
                  label="Remove"
                  confirmLabel={describeResult(entry) ? "Yes, remove with the result" : "Yes, remove"}
                  subject={entry.fullName}
                  onConfirm={() => removeEntry(entry)}
                />
              )}
            </li>
          ))}
        </ul>
      </Panel>
      {isAdmin && entries.length > 0 && <EntrySummary entries={entries} />}
      {isAdmin && tournament?.hasStarted && archers.length > 0 && (
        <ResultsForm
          archers={archers}
          isPublic={tournament.areResultsPublic}
          isBusy={isBusy}
          onSave={saveResults}
          onPublish={publishResults}
        />
      )}
      {tournament?.isOpen && <AddEntries tournamentId={id} isBusy={isBusy} onAdd={addEntry} />}
      {detail && isAdmin && <TransportList transport={transport} />}
      {detail && !isAdmin && (
        <TransportForm tournamentId={id} saved={transport[0]} />
      )}
    </div>
  );
}
