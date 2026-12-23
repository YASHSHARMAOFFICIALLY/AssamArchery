import { tournamentFields, transportFields } from "../src/lib/tournaments.ts";
import { recordActivity } from "./activity.ts";
import { checkAnswers } from "./answers.ts";
import { publishContent } from "./content.ts";
import { forUsers, isAdmin, refuse, reply } from "./http.ts";
import type { Routes } from "./http.ts";
import { canManageMembers } from "./members.ts";
import { cleanLine, isId, readFields } from "./request.ts";
import {
  addEntry, deleteTournament, listCandidates, listEntries, listTournaments, listTransport, removeEntry,
  saveTournament, saveTransport,
} from "./tournaments.ts";

const showTournaments = forUsers(canManageMembers, async ({ sql }, user) => {
  return reply(200, { tournaments: await listTournaments(sql, user) });
});

const showTournament = forUsers(canManageMembers, async ({ url, sql }, user) => {
  const id = url.searchParams.get("id");
  if (!isId(id)) return refuse(404, "Not found.");
  const [[tournament], entries, transport] = await Promise.all([
    listTournaments(sql, user, id),
    listEntries(sql, user, id),
    listTransport(sql, user, id),
  ]);
  if (!tournament) return refuse(404, "Not found.");
  return reply(200, { tournament, entries, transport });
});

/** Adds a tournament, or changes the one whose id is given. */
const editTournament = forUsers(isAdmin, async ({ request, env, sql }, user) => {
  const { id, ...fields } = await readFields(request);
  const answers = checkAnswers(tournamentFields, fields);
  if (typeof answers === "string") return refuse(400, answers);
  const { startDate, endDate, entryDeadline, maxArchers } = answers;
  if (endDate < startDate) return refuse(400, "The last day must not be before the first day.");
  if (entryDeadline > startDate) return refuse(400, "Entries must close on or before the first day.");
  if (Number(maxArchers) === 0) return refuse(400, "Allow at least one archer per district.");

  const isSaved = await saveTournament(sql, user.id, isId(id) ? id : null, answers);
  if (!isSaved) return refuse(404, "This tournament was deleted.");
  await recordActivity(sql, user, isId(id) ? "Changed" : "Published", `Tournament: ${answers.name}`);
  await publishContent(sql, env.FILES);
  return reply(200, { ok: true });
});

const removeTournament = forUsers(isAdmin, async ({ request, env, sql }, user) => {
  const { id } = await readFields(request);
  const isDeleted = isId(id) && await deleteTournament(sql, id);
  // Also after a refusal: an earlier try may have failed to publish.
  await publishContent(sql, env.FILES);
  if (!isDeleted) return refuse(409, "A tournament with entries cannot be deleted. Remove the entries first.");
  await recordActivity(sql, user, "Deleted", `Tournament: ${isDeleted.name}`);
  return reply(200, { ok: true });
});

const showCandidates = forUsers(canManageMembers, async ({ url, sql }, user) => {
  const id = url.searchParams.get("id");
  if (!isId(id)) return refuse(404, "Not found.");
  const search = cleanLine(url.searchParams.get("search"), 100) ?? "";
  return reply(200, { candidates: await listCandidates(sql, user, id, search) });
});

const enterMember = forUsers(canManageMembers, async ({ request, sql }, user) => {
  const { tournamentId, memberId } = await readFields(request);
  const isEntered = isId(tournamentId) && isId(memberId) && await addEntry(sql, user, tournamentId, memberId);
  if (isEntered) return reply(200, { ok: true });
  return refuse(409, "Not entered. Entries may be closed, or this category already has the most archers allowed.");
});

const withdrawMember = forUsers(canManageMembers, async ({ request, sql }, user) => {
  const { entryId } = await readFields(request);
  const isRemoved = isId(entryId) && await removeEntry(sql, user, entryId);
  if (!isRemoved) return refuse(409, "Not removed. Entries may be closed. Please ask the association.");
  return reply(200, { ok: true });
});

const editTransport = forUsers((user) => Boolean(user.districtId), async ({ request, sql }, user) => {
  const { tournamentId, ...fields } = await readFields(request);
  const answers = checkAnswers(transportFields, fields);
  if (typeof answers === "string") return refuse(400, answers);
  if (answers.departureDate < answers.arrivalDate) return refuse(400, "You cannot leave before you arrive.");
  const isSaved = isId(tournamentId) && user.districtId
    && await saveTransport(sql, user.districtId, tournamentId, answers);
  if (!isSaved) return refuse(409, "This tournament is over.");
  return reply(200, { ok: true });
});

export const tournamentRoutes: Routes = {
  "GET /api/tournaments": showTournaments,
  "POST /api/tournaments": editTournament,
  "POST /api/tournaments/delete": removeTournament,
  "GET /api/tournament": showTournament,
  "GET /api/tournament/candidates": showCandidates,
  "POST /api/entries": enterMember,
  "POST /api/entries/remove": withdrawMember,
  "POST /api/transport": editTransport,
};
