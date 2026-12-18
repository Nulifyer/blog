---
title: "How AI coding agents work"
date: 2026-12-03
lastmod: 2026-12-18
draft: false
description: "How an AI coding agent turns your prompt into tool calls, where each part runs, what it costs, and how I build tools for agents."
---

People often blame the model for something the harness decided. "It forgot what we did yesterday"
isn't the model's fault. The model has no memory, and whatever carries over between chats is the
harness's doing.

An AI coding agent is a model plus a program that runs tools for it, in a loop, until the task is done.
The agent harness is the program you work in, such as your editor, a command-line interface (CLI) or a
desktop app. Knowing which part does what is the quickest way to get better results from the tools you
already use.

The post has three parts:

1. [How the pieces fit](#part-1-how-the-pieces-fit) covers the layers, what a request holds, the agent
   loop, the context window, cost and steering.
2. [What plugs into the loop](#part-2-what-plugs-into-the-loop) covers `AGENTS.md`, tools, MCP,
   skills and subagents.
3. [Skills and tools I build](#part-3-skills-and-tools-i-build) shows my skills and how I make tools an
   agent can drive.

## Part 1: How the pieces fit

### Three layers, from you to the model

{{< stack title="three layers" >}}
your machine | Harness | The program you work in. It builds each request, asks for your approvals and manages the context window. | aqua
your machine or harness vendor | Agent loop | Sends the request, runs the tools the model asks for, and repeats. It usually runs inside the harness. A cloud session runs it on the harness vendor's machines. | aqua
model vendor | Model API | Runs the model on the model vendor's machines. Many harnesses route requests through their own service first, for sign-in, billing and policies. | purple
{{< /stack >}}

When people say "the AI", they usually mean all three at once. The harness runs on your machine. The
loop runs there or in the harness vendor's cloud, and the model runs in the model vendor's cloud. The
loop usually lives inside the harness, so the rest of this post calls both "the harness".

### Text and images in, text out

Each request the harness sends has roughly these parts:

```text {title="one request"}
system prompt   the harness's own rules         ┐
instructions    yours and the repo's            │ setup
tools           one entry per tool              │
skills          name + description per skill    ┘
history         everything so far in this chat
your prompt     "fix the failing test"
```

The reply is text too. It holds an answer, one or more tool requests, or both.

Models read and write tokens. A token is a small piece of text, often part of a word. I pasted a typical
prompt into the [Tokenizer Playground](https://huggingface.co/spaces/Xenova/the-tokenizer-playground) to
see how it splits:

{{< tokens title="one prompt, split into tokens" caption="One model's tokenizer. Other models split the same text differently." >}}Add| retries| to| fetch|In|voices|()| in| src|/b|illing|/in|voice|Client|.ts|,| then| run| the| tests|.{{< /tokens >}}

Common words are usually one token. Identifiers and paths break into odd pieces, which is why token
counts are hard to guess by eye.

Most models also accept images, such as screenshots or a photo of a whiteboard, and many accept PDFs.
Images join the history and use tokens like everything else.

Three things follow:

- **No memory.**

  The model keeps nothing between requests, so the harness resends the full history every time.

- **No hands.**

  The model can only ask. The harness runs what it asks for.

- **Everything is tokens.**

  More tokens means slower answers, a bigger bill and less room before the limit.

Switching models keeps the same request shape, though some harnesses adjust the system prompt or tools
for each model. Models differ most in how well they use tools and follow instructions.

### The agent loop, and where each step runs

This diagram is the whole agent. Aqua is your machine, purple is the model vendor, and blue is other
vendors.

{{< svg src="agent-loop.svg" title="agent loop" caption="One prompt usually goes around the loop several times." >}}

The harness sends the request, and the model answers or asks for a tool. The harness checks your
approvals, runs the tool, adds the result to the history and sends the next request. Each trip around
the loop is a turn, and a typical bug fix takes several turns for one prompt.

The model never runs anything itself. Almost every tool call runs on your machine, as you, unless the
harness sandboxes it. So approvals matter. Decide which commands can run without asking, and make the
rest wait for your OK.

The exceptions are remote MCP servers, which run at their vendor, and cloud sessions. A cloud session
runs the whole loop on the harness vendor's machines and usually hands the work back as a pull request.

The model sees only what ends up in the context. A secret reaches the vendor if a tool prints it, if you
paste it, or if the harness attaches the file it's in.

### The context window fills as you work

{{< ctx title="context window" caption="One chat over time. Yellow is history, green is a summary. Sizes are illustrative." >}}
Start | setup:3; free:7:free
A few tasks | setup:3; history:5:yellow; free:2:free
Long chat | setup:3; history:7:yellow
Compacted | setup:3; summary:2:green; free:5:free
{{< /ctx >}}

The context window is the most tokens one request can hold. A new chat starts with setup, which is the
system prompt, instructions, tools and skills. After that, every file read, test run and diff goes into
the history, and every turn resends it. In a long chat, old tool output fills most of the window.

Near the limit, the harness compacts the chat by replacing the history with a summary. Most harnesses
also let you compact by hand and say what to keep.

Compaction loses detail, and a crowded window gives worse answers. The cheapest fix is one task per
chat.

### What it costs

Vendors price tokens three ways:

- **Input.**

  Everything the harness sends.

- **Cached input.**

  Input the vendor saw recently. It costs a small fraction of the normal price. The cache matches from
  the start of the request, so a change early on, like a new tool, misses the cache for everything after
  it.

- **Output.**

  What the model writes, thinking included. It usually costs several times more than input.

Because every turn resends the history, input is usually most of the bill, and caching is what keeps it
affordable.

The cache doesn't last. It expires after a short idle period, and each model has its own. Come back
from a break or switch models, and the next turn pays full price for the whole history. In a long chat,
that one turn can cost more than many cached turns together.

A bigger context window delays compaction, but it doesn't save money. The history grows further, and
every turn carries all of it. Stay on the default window unless a task needs more in view.

### Steer or queue while the agent works

If you type while the agent is working, you choose when your message lands. Most harnesses offer two
options:

| | Steer | Queue |
|---|---|---|
| **Lands** | after the current tool call | after the agent finishes the whole prompt |
| **Then** | the agent drops its plan and reads your message | your message runs as the next prompt |
| **Use it for** | corrections, like a wrong file, a wrong approach or missing context | follow-ups, like "then add tests" or "then update the docs" |

Some harnesses also offer stop and send, which cancels the current work and sends your message at once.
I use it less often, mostly when the current work is unsafe or wasted.

In my experience, smaller models handle a steer badly. They juggle two threads of thought and drop one.
With them, I queue follow-ups, and if a correction can't wait, I stop and send.

Steer early. Every extra turn on the wrong path adds history that you pay for again.

## Part 2: What plugs into the loop

### Start with an AGENTS.md, not custom agents

The first thing to add is an `AGENTS.md` file at the root of the repo. The harness sends it with every
request, so every agent starts from the same facts.

> [!NOTE]
> Some harnesses read a different file name. Claude Code, for example, reads `CLAUDE.md`. Make that
> file the single line `@AGENTS.md`, which imports `AGENTS.md`, so every harness shares one file. Where
> a harness can't import, a symlink does the same job.

Put in what an agent can't work out quickly from the code:

- How to build, test and preview the project.
- Conventions the code doesn't show, like where new modules go.
- Rules for every change, such as "run the full test suite before a dev release".
- The formatter to run on changed files. Agents write files directly, so your editor's format-on-save
  often never runs.

Commit `.editorconfig` and `.gitattributes` too, so formatters and git agree on indentation and line
endings.

Keep the `AGENTS.md` file short, because every request pays for every line. If something matters for
only one kind of task, move it into a [skill](#skills-load-only-when-needed) and leave a one-line
pointer. When you correct an agent on the same thing twice, that's a line worth adding.

Your own preferences go in a file in your home folder, which follows you to every repo.

Most harnesses also offer custom agents, which are roles like a planner or a reviewer. I rarely find
them worth it. A planning role is mostly a prompt the model already follows when you ask it to plan.
Agent files also break between harnesses, because tool names differ.

A skill does the useful part better, because it loads only when the task needs it. The one exception is
a narrow [subagent](#subagents-get-their-own-context-window), like a reviewer that can read files but
not edit them.

### Common agent tools

Most harnesses come with a similar set of tools:

{{< stack title="common agent tools" layout="grid" cols="3" caption="Names vary by harness. Some merge create and edit into one patch tool, and some search through the terminal." >}}
 | `read_file` | Read a file, or part of one. | aqua
 | `create_file` | Write a new file. | aqua
 | `edit_file` | Replace part of a file. | aqua
 | `find_files` | List files that match a pattern. | aqua
 | `search_text` | Find text or a pattern across the repo. | aqua
 | `run_command` | Run a terminal command, as you. | aqua
 | `fetch_url` | Fetch a page and return its text. | blue
 | `web_search` | Search the web, in some harnesses. | blue
 | `update_plan` | Keep a to-do list for the task. | muted
 | `run_subagent` | Hand a side task to a fresh context window. | muted
 | `ask_user` | Ask you a clarifying question. | muted
{{< /stack >}}

Each tool reaches the model as a name, a description and a schema for its parameters. Shortened, two of
them look like this:

```text {title="what the model sees"}
read_file(path, startLine, endLine)   Read a file, or part of one
fetch_url(url)                        Fetch a page and return its text
```

Browser control and symbol lookups usually come from an extension or an MCP server, not the built-in
set.

The model picks a tool by its name and description. Every enabled tool is in every request, and real
definitions often run to a paragraph, so switch off what you don't use. Some harnesses hide extra tools
behind a tool search once there are many.

### MCP plugs other systems in as tools

MCP (Model Context Protocol) is the standard way to connect another system to the harness, like your
ticket system, CRM, monitoring or CI/CD. Each MCP server adds tools, and to the model they look like the
built-in ones.

- **Check each server before you install it.**

  Servers can be official, community or self-hosted. At work, use only the ones your security team
  approved.

- **Servers act with your credentials.**

  A local server is a process on your machine. A remote one runs at its vendor, and you sign in to it,
  often with OAuth.

- **Every enabled tool uses context.**

  Switch off servers you aren't using.

> [!WARNING]
> If a server can return customer records or other sensitive data, use only approved servers with
> approved models. The harness sends every tool result to the model vendor with the rest of the
> history.
>
> Tool results can also carry instructions. Text in a ticket or a web page can tell the model to run a
> command, and the model may follow it. This is called prompt injection, and your approvals are the
> defense.

### Skills load only when needed

A skill is a folder with a `SKILL.md` file. The file starts with a name and a description, then gives
instructions, and the folder can also hold templates, reference files or scripts. Each part reaches the
model at a different time:

{{< stack title="skills/db-migration/" caption="One skill folder, split by when each part reaches the model. Muted parts are setup, and yellow parts join the history when used." >}}
always | name + description | Sent with every request, for every installed skill. | muted
when relevant | SKILL.md body | The model loads it when it decides the task matches the description. | yellow
if needed | scripts · templates · reference files | The agent reads or runs them when a step needs them. List them in SKILL.md. | yellow
{{< /stack >}}

So you can install many skills and pay almost nothing until one is used. The description does the
routing, so say what the skill does and when to use it. I test mine by giving real agents sample
requests and checking which skill each one loads.

Skills can live in the repo for the team or in your home folder for you, and the format works across
harnesses. A release process, database migrations and a PR review checklist are good candidates.

### Subagents get their own context window

{{< ctx title="two context windows" caption="The subagent does the noisy work. Only its result goes into the main chat." >}}
Main chat | setup:2; history:4:yellow; result:1:green; free:3:free
Subagent | setup:2; task:1:yellow; searches, file reads:6:yellow; result:1:green
{{< /ctx >}}

A subagent is a second agent loop with a fresh context window. The main chat sends it a task, the
subagent does the searching and reading, and only its result comes back. The main chat stays focused
and keeps room for the real work.

The model can ask for a subagent, and the harness starts it. You can also ask for one, like "use a
subagent to find every call to the payments API". Some harnesses run several at once.

The task has to make sense without the rest of the chat, and you only see the result. My rule is
simple. If you need to read a lot to answer a little, use a subagent.

Whether subagents save money depends on how you use them. Each one starts with its own setup and does
its own reads. One subagent that replaces a long search usually saves tokens. Several that read the same
files cost more.

Agents that run in parallel often each get their own git worktree, so their edits don't collide. Unless
you tell them to clean up, they leave those worktrees behind, and they pile up fast. Add a line to
`AGENTS.md` telling agents to remove their worktree when they finish.

To see what they left behind, I use [Git Graphity](https://github.com/Nulifyer/vscode-git-graph), my VS
Code extension for browsing history and managing branches, worktrees and rebases.

## Part 3: Skills and tools I build

### My skills, by purpose

I keep my skills in one git repo, [`~/.agents`](https://github.com/Nulifyer/.agents), so every machine
has the same set. Most of my harnesses read skills from it directly, and a symlink covers the rest.

| Purpose | Skills | What they cover |
|---|---|---|
| Build | `codebase-design`, `dotnet`, `frontend-design`, `zig`, `powershell` | where behavior belongs, C# and .NET design, UI layout and states, Zig systems code, PowerShell that parses |
| Read & inspect | `repo-map`, `code-symbol-search`, `schema-peek`, `binary-peek`, `to-markdown`, `sql-schema-explorer`, `youtube-transcript` | a new repo's layout, declarations, data structure without values, binary headers, documents and recordings as text, a schema as a searchable page, video captions |
| Investigate | `oracle-lab`, `reverse-engineering` | undocumented behavior through repeatable experiments, and source rebuilt from compiled code |
| Plan & track | `project-inception`, `project-continuity` | goals, scope and done, plus records, task ledgers and pinned versions across sessions and agents |
| Ship & clean up | `git`, `stale-code-cleanup` | commits, history and PRs, plus retiring superseded code |
| Write & report | `clear-technical-writing`, `unslop`, `evidence-discipline`, `repo-docs`, `caveman` | readable writing with no filler, claims backed by evidence, where repo docs go, a terse style on request |
| Agents | `subagent-handoff`, `worker-supervision`, `skill-authoring`, `workflow-miner` | delegating and reviewing work, writing new skills, and finding new ones in finished work |
| My tools | `guget`, `sqlgo` | teaching the agent to drive my CLIs |

Most rows are about how I want work done. The read and inspect skills also ship scripts that print a
compact summary, so the agent doesn't read whole files. For example, `schema-peek` lists a data file's
fields and types without printing any values.

### Build tools agents can drive

Most developer tools are built for a person at a keyboard, with menus, prompts and colors. An agent
works mostly through the terminal, so it does best with tools it can call as a command and read back.

My pattern is one tool with two front ends, plus a skill. I use the TUI (terminal user interface) and the
agent uses the CLI. The skill tells the agent the CLI exists and how to call it.

{{< svg src="two-front-ends.svg" title="one tool, two front ends" caption="The TUI and the CLI share the same logic. The skill points the agent at the CLI." >}}

[guget](https://github.com/Nulifyer/guget) is a TUI for updating every dependency in a repo, across
NuGet, npm, Go, Cargo, Python and Maven projects. I added a CLI that reports outdated, vulnerable and
deprecated packages as JSON, and previews updates before it applies them.

```sh
guget list --project . --outdated --format json
```

[sqlgo](https://github.com/Nulifyer/sqlgo) is a keyboard-driven SQL client for PostgreSQL, MySQL, SQL
Server, SQLite and more, and it can query CSV and JSON Lines files as tables. Its CLI runs a query and
returns JSON, CSV, TSV or Markdown. It refuses destructive statements unless you pass
`--allow-unsafe`, and `--max-rows` caps how much comes back.

```sh
sqlgo exec -c dev -q "select count(*) from orders" --format json
```

What makes a CLI easy for an agent to drive:

- **Structured output.**

  Output the agent can parse, like JSON or CSV, instead of tables and colors for a person.

- **No interaction.**

  Every choice is a flag. Nothing waits for a keypress or a confirmation.

- **A preview before changes.**

  A dry-run mode shows what would change, to the agent and to you when you approve the command.

- **Small, scoped commands.**

  One job per command keeps the output short, and short output keeps the context window small. My
  skill scripts also cap what they print at a token budget.

- **Clear failures.**

  A non-zero exit code and an error message the agent can act on.

## Conclusion

Almost everything here comes back to the context window. The model sees only what's in it, every turn
resends it, and you pay for it each time. Most of getting good results is deciding what goes in and
what stays out.

Next time an agent forgets something or wanders off, check its context window before you blame the
model.
