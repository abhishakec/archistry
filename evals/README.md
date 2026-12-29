# Archistry evals

From cheapest to most expensive. Run the first layer before and after a change
to SKILL.md, a reference or a script. The other two start agent sessions and
cost money.

1. **Engine checks.** They need only Node, no agent and no browser. The same
   ones run in CI on Linux and Windows.
   - `node scripts/archistry.mjs check` rebuilds all 50 examples in memory and
     fails if a `.drawio` or `.html` differs from the committed file, then
     compares the golden layout. Run it after every engine change.
   - `node evals/stress.mjs` builds every type with content the examples do not
     have: fewer and twice as many items, labels three times as long, no icons,
     unknown icons and kinds, missing fields, other alphabets, links to ids that
     do not exist, files saved as UTF-16, every alias, every header style and
     specs from version 1. Each build must give a valid picture without text
     outside its box, or stop with a clear message. About 2,000 builds in 15 to
     60 seconds. `node evals/stress.mjs raci --only long-labels --save out`
     narrows it and keeps the files.
   - `node evals/cli-check.mjs` checks lessons, reports, setup blocks, odd files
     and folders, and exit codes.
   - `node evals/regress.mjs . out.json` builds all types and examples through
     the CLI, round-trips draw.io and HTML, and writes a JSON of exit codes and
     output hashes. Run it on the old and the new copy and compare the two
     files: any difference is a functional change.
2. **Trigger evals** (`trigger-evals.json`). 38 realistic prompts: 28 that
   should load this skill and 10 near-misses that should not (Mermaid, AWS,
   Apex, charts, slides, user stories). Run each in a fresh `claude -p` session
   in a project that has the skill installed, stop at the first tool calls and
   check whether the Skill tool loaded `archistry`. Run each prompt more than
   once; the result varies. Sessions get coding-agent tools only (see Isolation
   below); `ACCOUNT_TOOLS=1` keeps the account's tools. Measured on the shipped
   description (2026-12-29, one run per prompt): 28 of 28 should-trigger and 10
   of 10 should-not. That run had 40 prompts. The two it missed asked for an
   automation map, a type that 2.0 removed, so they were taken out.
3. **Behaviour evals** (`cases.json`). Thirteen realistic requests, each scored
   on what the agent actually produced and ran (specs, drawio text, the commands
   in the session log), not on what it says. Each case runs in a throwaway
   project with only the skill installed and only coding-agent tools. Run every
   case three times (`--repeat 3`): one run varies too much to compare. A case
   passes when most of its runs pass every check. Cases 12 and 13 test
   self-healing: in 12 the user flags an issue, and the agent must fix the spec,
   rebuild and record a lesson; in 13 the project already has lessons, which
   must be followed. Subjective quality (does the picture read well) needs a
   human looking at the exported image.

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

Behaviour on 2026-12-29 (release 2.0). Cases are in `cases.json`, scores in
`results/`:

| Agent and model                                 | Setup block | Runs   | Result                             |
| ----------------------------------------------- | ----------- | ------ | ---------------------------------- |
| Claude Code, Sonnet                             | no          | 13 x 3 | 12 of 13 (`behaviour-latest.json`) |
| Claude Code, Sonnet, cases 12 and 13            | yes         | 2 x 3  | 2 of 2                             |
| Codex, default model, cases 1 2 4 5 6 12 13     | yes         | 7 x 1  | 7 of 7                             |
| Antigravity, Gemini Helium (Medium), same seven | yes         | 7 x 1  | 7 of 7                             |

The miss is case 13. Its prompt asks for a RACI and names neither Salesforce nor
a diagram. Without the setup block two of three sessions answered with a text
table and never opened the skill, so the lessons were not read.
`archistry learn` now gives a tip when a project has no setup block. In case 8
one of three runs left the replaced and retired labels off the links. One run
per case, as for Codex and Gemini, shows that the workflow works there; it is no
pass rate.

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
  `--agent claude|codex|antigravity` picks the harness (default `claude`; use
  `--setup` with the other two), `CODEX_CLI` and `ANTIGRAVITY_CLI` point at
  their programs, `--account-tools` keeps the account's Artifact and connector
  tools, `--copy` installs a copy instead of a junction.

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
