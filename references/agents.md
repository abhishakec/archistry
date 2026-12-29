# Notes per agent, system and sandbox

The skill needs two things from an agent: it can read files and it can run
`node`. Nothing here depends on one vendor. "Your harness" is the program you
run in: Claude Code, Codex, Gemini CLI, Copilot, Cursor or another.

## Calling the command

`archistry` in every document means:

```bash
node "<skill folder>/scripts/archistry.mjs" <command> ...
```

- **All systems:** quote paths with spaces. Forward slashes work on Windows too:
  `node "C:/Users/me/.agents/skills/archistry/scripts/archistry.mjs" types`.
- Run it from the user's project, not from the skill folder: relative paths and
  the lessons file depend on the current folder.
- A variable or alias set in one call may be gone in the next. Write the full
  command every time.
- Run builds one after the other, or at most a few at the same time.
- Exit codes: `0` passed, `1` a wrong command or file, `2` failed (a bad spec,
  validation errors or a failed image export), `3` warnings with `--strict`.
- `--json` on `build`, `validate`, `lessons` and `check` gives the result as
  JSON. A spec of `-` is read from standard input.

## Writing the spec file

- Prefer your file-writing tool. Start from
  `archistry init <type> -o diagrams/<name>.json`: it writes clean UTF-8. Create
  the folder first; add `--force` only to replace a file you made yourself.
- Save as UTF-8. A byte order mark and UTF-16, which some Windows tools write,
  are read too.
- **Windows PowerShell 5.1:** `Set-Content` without `-Encoding utf8` writes the
  system code page and breaks letters such as é and •. Write the file with your
  tool instead, or with `[IO.File]::WriteAllText($path, $json)`, which writes
  UTF-8 (`$path` must be absolute).
- **bash, zsh, Git Bash:** quote the heredoc marker (`<<'EOF'`), so that `$` and
  backticks in labels stay as they are.
- JSON has no comments and no comma after the last item.

## When something is missing

| Missing              | What to do                                                                                                                                                                                               |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **A shell**          | Write the spec file, give the user the exact build command, and say that it has not been built or checked. Do not write the HTML or draw.io file by hand instead                                         |
| **Node.js 18+**      | `node --version` tells. Ask the user to install it; do not install software yourself                                                                                                                     |
| **A browser**        | `.drawio`, `.html` and `.svg` still work. Use `--format drawio,html,svg`, and tell the user that Export > PNG in the HTML page makes the image                                                           |
| **Image viewing**    | Build with `--json`, clear every error, warning and note, check that labels are short and that linked cards share rows. Then say that nobody has looked at the picture and ask the user to open the HTML |
| **The error stream** | `init` prints lessons there. Run `archistry lessons --type <type>`                                                                                                                                       |
| **Web access**       | Building never needs it. Only product facts do: say which ones you could not check                                                                                                                       |
| **A user to ask**    | Use plausible placeholders, set `"illustrative": true`, and list them in the reply                                                                                                                       |

**A sandbox that blocks programs.** PNG and JPG start a browser and use the
system's temporary folder; a sandbox can block either one. The build then prints
`ERROR image export` and still writes the other files. A blocked browser is
given up after about a minute. So build `drawio,html` first and ask for the
image in a command of its own, last. Try SVG first. If the user needs a PNG, ask
your harness for permission to run that one command outside the sandbox. Do not
turn the sandbox off.

## Small context: what to read, in this order

1. `SKILL.md`: the rules, the Workflow, and the row of your type in the
   catalogue.
2. The starter: `archistry init <type>`. Most are 2 to 10 KB;
   `lightning-page-mockup` is 28 KB, so write that one to a file and read a part
   of it.
3. The one reference in the Read column. In `matrix.md`, `tree.md` and
   `canvas.md` read only the section of your type.
4. `spec-common.md` when you need a colour, an icon, a card field or a line
   style. Use `archistry icons search <text>` rather than a list of all icons.

Never load `examples/*.html`, `examples/*.drawio`, `assets/` or `scripts/`: one
example page is over 500 KB, and nothing in it helps to write a spec. Do not
print an SVG or HTML output either; look at the PNG.

## Agents

Checked against the vendors' documentation on 2026-12-29. "Tested" means that
this project's evals were run in that agent.

| Agent              | Where it finds skills                                                                                                      | How to call the skill                                            | Instruction file (`archistry setup`) | Tested                                                     |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- | ------------------------------------ | ---------------------------------------------------------- |
| **Claude Code**    | `.claude/skills/`, `~/.claude/skills/`                                                                                     | By itself, or `/archistry`                                       | `CLAUDE.md`                          | Yes: 2.0 evals, Claude Sonnet, 2026-12-29                  |
| **OpenAI Codex**   | `.agents/skills/` from the current folder up to the repository root, `~/.agents/skills/`                                   | `$archistry` or `/skills`; by itself when the name fits the task | `AGENTS.md`                          | Partly: 7 tasks on 2.0, with `archistry setup`, 2026-12-29 |
| **Gemini CLI**     | `.gemini/skills/` or `.agents/skills/`, and the same under your home folder                                                | By itself, after you confirm                                     | `GEMINI.md`                          | No                                                         |
| **GitHub Copilot** | `.github/skills/`, `.claude/skills/` or `.agents/skills/`; `~/.copilot/skills/` or `~/.agents/skills/` (varies per editor) | By itself, or `/archistry` in VS Code                            | `.github/copilot-instructions.md`    | No                                                         |
| **Cursor**         | See Cursor's current documentation                                                                                         | Through the rule file                                            | `.cursor/rules/archistry.mdc`        | No                                                         |
| **Windsurf**       | Not checked                                                                                                                | Through the rule file                                            | `.windsurf/rules/archistry.md`       | No                                                         |

Gemini models were tested through the Antigravity CLI, not through Gemini CLI: 7
tasks on 2.0 with Gemini Helium (Medium), 2026-12-29. Antigravity reads
`.agents/skills/` and `AGENTS.md`.

- **The folder must be called `archistry`**: the Agent Skills format wants the
  folder name to match the `name` of the skill.
- **Codex:** since CLI 0.176.0 the first list of skills shows only names and
  places, not descriptions, so "draw our case process" may not find this skill
  by itself. Run `archistry setup --harness agents` once per project, or start
  the request with `$archistry`. `AGENTS.md` files together are read up to 32
  KiB by default; the block is about 1 KB.
- **Gemini CLI:** it asks for consent before it opens a skill. It reads
  `GEMINI.md`; a project that sets `context.fileName` to `AGENTS.md` needs
  `--harness agents`.
- **Helper agents and parallel work:** a helper usually starts without your
  context. Give it the absolute path of `SKILL.md`, one spec file, and the
  user's facts. Let one agent record the lessons, so that the same issue is not
  written down twice in different words.

## Project setup

```bash
archistry setup [project-dir] [--harness auto|all|claude,copilot,agents,gemini,cursor,windsurf] [--dry-run] [--remove]
```

It finds the agents in use from their files and folders (`AGENTS.md` when it
finds none), and writes only between `<!-- archistry:start -->` and
`<!-- archistry:end -->`. Running it again refreshes the block, `--remove` takes
it out, `--dry-run` shows what would change. A NOTE says when the skill lies
outside the project and the home folder: the block then works on this machine
only. In a project with `AGENTS.md` but no `CLAUDE.md`, the Claude Code block
goes to `.claude/rules/archistry.md`, so that Claude Code keeps reading
`AGENTS.md`.

## Sources

- Agent Skills format: <https://agentskills.io/specification>
- Claude Code: <https://code.claude.com/docs/en/skills>
- Codex skills: <https://learn.chatgpt.com/docs/build-skills>, AGENTS.md:
  <https://learn.chatgpt.com/docs/agent-configuration/agents-md>
- Gemini CLI skills: <https://geminicli.com/docs/cli/skills/>, GEMINI.md:
  <https://geminicli.com/docs/cli/gemini-md/>
- Copilot:
  <https://docs.github.com/en/copilot/concepts/agents/about-agent-skills>
