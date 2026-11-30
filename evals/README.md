# Archistry evals

Three layers, from cheapest to most expensive. Run them before changing
SKILL.md, a reference or a script, and again after.

1. **Regression** (`node evals/regress.mjs . out.json`). Builds all 49 types and
   the shipped examples, validates them, round-trips draw.io and HTML, and runs
   the CLI commands. It prints a summary and writes a JSON of exit codes and
   output hashes. Run it on the old and the new copy and compare the two JSON
   files: any difference is a functional change. It needs only Node.
2. **Trigger evals** (`trigger-evals.json`). 35 realistic prompts: 25 that
   should load this skill and 10 near-misses that should not (Mermaid, AWS,
   Apex, charts, slides, user stories). Run each in a fresh `claude -p` session
   in a project that has the skill installed, stop at the first tool calls and
   check whether the Skill tool loaded `archistry`. Run each prompt more than
   once; the result varies. Measured on the shipped description (2026-11-27): 25
   of 25 should-trigger and 9 of 10 should-not. The one known miss is the AWS
   data-lake prompt, which loads the skill in a project where it is the only
   diagram skill; an explicit "not for AWS" in the description did not change
   that (0 of 3), so it was left out.
3. **Behaviour evals** (`cases.json`). Eleven realistic requests, each scored on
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
1,000. Triggering is sensitive to wording: earlier shorter rewrites lowered
triggering on service blueprint, branching strategy and similar prompts, and
adding "or document" plus "lead or case handling" was what brought
process-documentation requests in. Do not reword it without re-running these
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
