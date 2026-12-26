import { describeResult, readResults } from "../src/lib/results.ts";
import { tournamentFields, transportFields } from "../src/lib/tournaments.ts";
import { recordActivity } from "./activity.ts";
import { checkAnswers } from "./answers.ts";
import { publishContent } from "./content.ts";
import { forUsers, isAdmin, refuse, reply, replySaved, tryPublish } from "./http.ts";
import type { Routes } from "./http.ts";
import { canManageMembers } from "./members.ts";
import { cleanLine, isId, readFields } from "./request.ts";
import { publishResults, saveResults, setResultsPublic } from "./results.ts";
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
  const { id, version, ...fields } = await readFields(request);
  if (id !== undefined && !isId(id)) return refuse(400, "Request not understood.");
  const answers = checkAnswers(tournamentFields, fields);
  if (typeof answers === "string") return refuse(400, answers);
  const { startDate, endDate, entryDeadline, maxArchers } = answers;
  if (endDate < startDate) return refuse(400, "The last day must not be before the first day.");
  if (entryDeadline > startDate) return refuse(400, "Entries must close on or before the first day.");
  if (Number(maxArchers) === 0) return refuse(400, "Allow at least one archer per district.");

  const seen = id ? { id, version: String(version) } : null;
  const isSaved = await saveTournament(sql, user.id, seen, answers);
  if (!isSaved) return refuse(409, "Someone else changed or deleted this tournament. Press Cancel and open it again.");
  await recordActivity(sql, user, seen ? "Changed" : "Published", `Tournament: ${answers.name}`);
  return replySaved(await tryPublish(env, publishContent(sql, env.FILES), publishResults(sql, env.FILES)));
});

const removeTournament = forUsers(isAdmin, async ({ request, env, sql }, user) => {
  const { id } = await readFields(request);
  const isDeleted = isId(id) && await deleteTournament(sql, id);
  // Also after a refusal: an earlier try may have failed to publish.
  const warning = await tryPublish(env, publishContent(sql, env.FILES));
  if (!isDeleted) return refuse(409, "A tournament with entries cannot be deleted. Remove the entries first.");
  await recordActivity(sql, user, "Deleted", `Tournament: ${isDeleted.name}`);
  return replySaved(warning);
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

const withdrawMember = forUsers(canManageMembers, async ({ request, env, sql }, user) => {
  const { entryId } = await readFields(request);
  const removed = isId(entryId) ? await removeEntry(sql, user, entryId) : null;
  // Only admins can remove an entry that has a result.
  const warning = isAdmin(user) ? await tryPublish(env, publishResults(sql, env.FILES)) : undefined;
  if (!removed) return refuse(409, "Not removed. Entries may be closed. Please ask the association.");
  // With the result, because it is gone from everywhere else.
  const subject = [removed.person, removed.tournament, describeResult(removed)].filter(Boolean).join(", ");
  await recordActivity(sql, user, "Removed entry", subject, removed.roleId);
  return replySaved(warning);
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

// Enough for the most results that readResults accepts.
const MAX_RESULTS_BYTES = 250_000;

const RESULTS_REFUSED = "Not saved. Someone else changed one of these results or removed an entry, or the "
  + "tournament has not started. Go back to the tournaments and open this one again.";

const editResults = forUsers(isAdmin, async ({ request, env, sql }, user) => {
  const { tournamentId, results: sent } = await readFields(request, MAX_RESULTS_BYTES);
  const results = readResults(sent);
  if (!isId(tournamentId) || !results?.every(({ entryId }) => isId(entryId))) {
    return refuse(400, "Use whole numbers: a place from 1 to 999 and a score from 0 to 9999.");
  }
  const isSaved = await saveResults(sql, tournamentId, results);
  if (!isSaved) return refuse(409, RESULTS_REFUSED);
  const [tournament] = await listTournaments(sql, user, tournamentId);
  await recordActivity(sql, user, "Saved results", `${tournament.name}, ${results.length} changed`);
  return replySaved(await tryPublish(env, publishResults(sql, env.FILES)));
});

const showOrHideResults = forUsers(isAdmin, async ({ request, env, sql }, user) => {
  const { tournamentId, isPublic } = await readFields(request);
  if (!isId(tournamentId) || typeof isPublic !== "boolean") return refuse(400, "Request not understood.");
  const name = await setResultsPublic(sql, tournamentId, isPublic);
  if (!name) return refuse(409, "Save at least one result first.");
  await recordActivity(sql, user, isPublic ? "Showed results on website" : "Hid results from website", name);
  return replySaved(await tryPublish(env, publishResults(sql, env.FILES)));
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
  "POST /api/results": editResults,
  "POST /api/results/public": showOrHideResults,
};
