# Interview-prep overhaul

**Intent.** Turn the tracker into an interview-preparation tool: solves log themselves, and the app says exactly what to do today. Primarily for its owner; existing multi-user accounts keep working.

**Goals.** Correct spaced repetition; near-zero logging effort; breadth across interview patterns by a chosen date; honest readiness, not vanity stats.
**Non-goals (this round).** Browser extension, AI coach, email verification.
**Anti-goals.** Storing LeetCode passwords or cookies; showing answers before recall; guilt-inducing backlogs.

## Approaches
- **Upgrade in stages (chosen; owner delegated the decision).** Keeps Next.js, Postgres and data; every stage usable.
- Full rebuild: cleanest, but nothing usable until late.
- Extension first: least friction, but depends on LeetCode's markup.

## Decisions
- **Scheduler:** FSRS (`ts-fsrs`), whole-day intervals, grades Again/Hard/Good/Easy. Every solve and review is an event (`Review`); memory state is always a replay of events, so undo, re-rating and retention changes are exact.
- **No forced pre-interview review.** If a problem's due date is after the interview, FSRS already predicts recall above target on the day. The final week fills spare time with the weakest memories instead.
- **Daily plan:** a time budget, split by phase. More than 21 days out ~60% new; 8-21 days ~30%; last 7 days none. No date: steady learning mix.
- **Recall or re-solve:** re-solve after a weak grade or if not coded in 30 days; otherwise a quick recall.
- **Next new problem:** least-secure pattern first, prerequisites respected, core (Blind 75) problems first.
- **Solid pattern:** at least 3 problems with predicted recall of 80%+ and a week or more of stability.
- **Sync:** public LeetCode profile by username (latest 20 accepted). Synced solves count as a provisional "Good" until rated.
- **Google linking:** automatic linking by email removed; it allowed pre-registration account takeover.
- **Look:** the original theme. Warm paper, black ink, LeetCode orange for charts and highlights, teal/amber/red for memory, soft corner glows and lifted panels. (A cool blue version was tried and dropped.)
