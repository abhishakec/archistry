# Archistry evals

Three layers, from cheapest to most expensive. Run them before changing
SKILL.md, a reference or a script, and again after.

1. **Regression** (`node evals/regress.mjs . out.json`). Builds all 50 types and
   the shipped examples, validates them, round-trips draw.io and HTML, and runs
   the CLI commands. It prints a summary and writes a JSON of exit codes and
   output hashes. Run it on the old and the new copy and compare the two JSON
   files: any difference is a functional change. It needs only Node.
2. **Trigger evals** (`trigger-evals.json`). 37 realistic prompts: 27 that
   should load this skill and 10 near-misses that should not (Mermaid, AWS,
   Apex, charts, slides, user stories). Run each in a fresh `claude -p` session
   in a project that has the skill installed, stop at the first tool calls and
   check whether the Skill tool loaded `archistry`. Run each prompt more than
   once; the result varies. Sessions get coding-agent tools only (see Isolation
   below); `ACCOUNT_TOOLS=1` keeps the account's tools. Measured on the shipped
   description (2026-11-30): 27 of 27 should-trigger and 10 of 10 should-not.
   The AWS data-lake prompt, which loaded the skill in the earlier runs, did not
   this time; do not read that as fixed, it moves between runs.
3. **Behaviour evals** (`cases.json`). Twelve realistic requests, each scored on
   what the agent actually produced and ran (specs, drawio text, the commands in
   the session log), not on what it says. Each case runs in a throwaway project
   with only the skill installed and only coding-agent tools. Run every case
   three times (`--repeat 3`): one run varies too much to compare. A case passes
   when most of its runs pass every check. Subjective quality (does the picture
   read well) needs a human looking at the exported image.

Things the evals found, kept here so they are not forgotten: PNG/JPG export can
fail on Windows when the Edge launcher returns before the headless browser
writes its output, while `archistry doctor` still reports the browser as found.
SKILL.md step 6 says what to do.

About the description: the Agent Skills spec limits it to 1,024 characters, and
a longer one stopped the skill loading in some harnesses, so it is kept at about
1,000 (1,022 now). Triggering is sensitive to wording: earlier shorter rewrites
lowered triggering on service blueprint, branching strategy and similar prompts,
adding "or document" plus "lead or case handling" was what brought
process-documentation requests in, and the single word "agenda" in the discovery
list is what makes "draft the agenda for our 3-day workshop" load the skill (0
of 4 without it, 4 of 4 with it). Do not reword it without re-running these
prompts, several times each.

Behaviour on 2026-11-30 (Sonnet, three runs per case): 11 of 11 cases pass, and
3 of 3 with `--setup` (cases 2, 4 and 5). What closed the gap from 6 of 11:

- The scorer checked the wrong things in two cases: whether `erd-from-sfdx` ran
  (it now reads the session log, not the subtitle) and how scope is marked (in
  scope / out of scope now count, not only "phase").
- The spec field `"illustrative"`: the build asks for it until it is set, which
  agents answer reliably; a rule in the prose alone was followed only some of
  the time.
- Hard rules in SKILL.md step 1 and 3: a process on a record with statuses is a
  business process plus a state lifecycle (the build also reminds), discovery
  marks scope, and an ERD from a repo runs `erd-from-sfdx` instead of reading
  XML by hand.
- Isolation. Newer Claude Code gives a `-p` session the signed-in account's
  claude.ai connectors and Artifact tools even with `--setting-sources project`;
  they competed with the skill ("slide" became a claude.ai deck). The runner now
  passes `--strict-mcp-config` and `--tools` with coding-agent tools only;
  `--account-tools` turns that off.

Still variable: case 10 names routing skills in 2 of 3 runs.

Case 12 (`automation-map`, added 2026-11-30): 3 of 3 runs load the skill, run
`automation-from-sfdx`, flag both Apex triggers and the unordered flows, and
leave out the decoys (a screen flow and a scheduled flow). Its fixture is
`evals/fixtures/automation-project.mjs`, which `regress.mjs` also uses to pin
the generator's output. Cases 1 to 11 were last run earlier the same day, before
this change.

Isolation applies to both runners. A newer Claude Code gives a `-p` session the
signed-in account's claude.ai connectors and Artifact tools. In the trigger
suite that made 3 prompts ("fit-gap", "branching strategy", "draft the agenda")
load Claude Docs or Artifact first and report as misses of the skill, which
looked like a description regression and was not. Compare runs only when both
used the same tool set.

## Recording results (picked up by Command Centre)

Command Centre finds evals for any skill and derives a quality score from the
saved results, so save each run under `evals/results/`:

- Trigger: `node evals/trigger-run.mjs <project> evals/trigger-evals.json`
  writes `results/trigger-latest.json` by default.
- Behaviour:
  `node evals/behaviour-run.mjs <skill-dir> evals/cases.json <out-dir> 2 --repeat 3`,
  then `node evals/behaviour-score.mjs <out-dir>` grades the cases and writes
  `results/behaviour-latest.json`. Options: `--only 2,4` runs some cases,
  `--setup` runs `archistry setup` in each project first (the installed
  experience), `--model <alias or id>` picks the model (default `sonnet`),
  `--account-tools` keeps the account's Artifact and connector tools, `--copy`
  installs a copy instead of a junction.

The score is behaviour pass rate (45), trigger recall (25), trigger precision
(15) and description fit (15). No saved results, no score.

## Running on Windows

- Set `CLAUDE_CLI` when `claude` on PATH is only a `.cmd` shim: point it at
  `claude.exe` (current npm installs ship one at
  `%APPDATA%\npm\node_modules\@anthropic-ai\claude-code\bin\claude.exe`), or at
  a `.js` launcher, which the runners start through Node.
- Do not run the trigger and behaviour suites at the same time. Under that load
  sessions time out before their first tool call, and the Claude Code CLI can
  crash at start-up (`Maximum call stack size exceeded`, with a stderr file of
  several GB). Run them one after the other at concurrency 2, and re-run any
  case that ended with `timeout` or no turns before you read the score. A run
  that hits the account's usage limit ends every session after one turn with $0
  cost: wait for the reset and run it again.
