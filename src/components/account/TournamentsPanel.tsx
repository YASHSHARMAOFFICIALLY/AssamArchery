"use client";

import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { ConfirmButton } from "@/components/account/ConfirmButton";
import { useRefresh, useServerData } from "@/components/account/queries";
import { TournamentView } from "@/components/account/TournamentView";
import { ActionButton, Message, Panel } from "@/components/account/ui";
import { FormField } from "@/components/ui/FormField";
import { postJson } from "@/lib/api";
import { tournamentFields } from "@/lib/tournaments";
import type { Tournament } from "@/lib/tournaments";
import { formatDate } from "@/lib/utils";

type TournamentFormProps = { tournament: Tournament | null; onDone: (text: string) => void };

/** Adds a tournament, or changes the given one. */
function TournamentForm({ tournament, onDone }: TournamentFormProps) {
  const [error, setError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const form = useRef<HTMLFormElement>(null);

  // The form opens above the list, which may be off the screen.
  useEffect(() => {
    form.current?.scrollIntoView({ block: "center" });
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const entries = new FormData(event.currentTarget);
    const answers = {
      ...Object.fromEntries(entries),
      categories: entries.getAll("categories"),
      id: tournament?.id,
      version: tournament?.version,
    };
    setIsSaving(true);
    const result = await postJson("/api/tournaments", answers);
    setIsSaving(false);
    if (result.error) setError(result.error);
    else onDone(result.warning ?? "Saved. It is also shown in the calendar on the website.");
  }

  return (
    <form ref={form} method="post" onSubmit={handleSubmit} className="mb-5 rounded-card bg-card-gray p-4">
      <div className="grid items-start gap-4 md:grid-cols-2">
        {tournamentFields.map((field) => {
          const value = tournament?.[field.name as keyof Tournament];
          return (
            <FormField
              key={field.name}
              field={field}
              value={Array.isArray(value) ? value : String(value ?? "")}
            />
          );
        })}
      </div>
      <Message text={error} isError />
      <div className="flex gap-2">
        <ActionButton type="submit" disabled={isSaving}>
          Save tournament
        </ActionButton>
        <ActionButton look="plain" onClick={() => onDone("")}>
          Cancel
        </ActionButton>
      </div>
    </form>
  );
}

/** Tournaments. Admins create them, district officers enter their members. */
export function TournamentsPanel({ isAdmin }: { isAdmin: boolean }) {
  const { data, error: loadError } = useServerData<{ tournaments: Tournament[] }>("/api/tournaments");
  const tournaments = data?.tournaments;
  const refresh = useRefresh();
  const [openId, setOpenId] = useState("");
  const [editing, setEditing] = useState<Tournament | "new" | null>(null);
  const [message, setMessage] = useState({ text: "", isError: false });

  function handleDone(text: string) {
    setEditing(null);
    setMessage({ text, isError: false });
    refresh();
  }

  async function deleteTournament(id: string) {
    const { error, warning } = await postJson("/api/tournaments/delete", { id });
    if (error) setMessage({ text: error, isError: true });
    else handleDone(warning ?? "Deleted.");
  }

  if (openId) {
    return (
      <TournamentView
        id={openId}
        isAdmin={isAdmin}
        onClose={() => {
          setOpenId("");
          handleDone("");
        }}
      />
    );
  }
  return (
    <Panel title="Tournaments">
      {isAdmin && !editing && (
        <ActionButton onClick={() => setEditing("new")} className="mb-4">
          Add tournament
        </ActionButton>
      )}
      {editing && (
        <TournamentForm
          key={editing === "new" ? "new" : editing.id}
          tournament={editing === "new" ? null : editing}
          onDone={handleDone}
        />
      )}
      <Message text={loadError || message.text} isError={Boolean(loadError) || message.isError} />
      {tournaments?.length === 0 && <p className="text-sm text-body">No tournaments yet.</p>}
      <ul className="divide-y divide-line">
        {tournaments?.map((tournament) => (
          <li key={tournament.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
            <div className="min-w-0 flex-1 basis-60 text-sm/[22px] text-body">
              <p className="font-semibold wrap-anywhere text-ink">{tournament.name}</p>
              <p>
                {formatDate(tournament.startDate)} to {formatDate(tournament.endDate)}, {tournament.venue}
              </p>
              <p>
                {tournament.isOpen ? `Entries open until ${formatDate(tournament.entryDeadline)}` : "Entries closed"},{" "}
                {tournament.entryCount} entered
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <ActionButton aria-label={`Entries of ${tournament.name}`} onClick={() => setOpenId(tournament.id)}>
                Entries
              </ActionButton>
              {isAdmin && (
                <ActionButton look="plain" aria-label={`Change ${tournament.name}`} onClick={() => setEditing(tournament)}>
                  Change
                </ActionButton>
              )}
              {isAdmin && tournament.entryCount === 0 && (
                <ConfirmButton
                  label="Delete"
                  confirmLabel="Yes, delete"
                  subject={tournament.name}
                  onConfirm={() => deleteTournament(tournament.id)}
                />
              )}
            </div>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
