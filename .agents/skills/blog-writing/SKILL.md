---
name: blog-writing
description: Use when drafting, converting, editing or reviewing a post in content/posts/ of this Hugo blog, including its front matter and figure captions. Do not use for theme code, project pages generated from GitHub, or the README.
---

# Blog writing

Posts on this site are articles for developers. They should read like a person who knows the subject
explaining it to a colleague: plain, direct, a little opinionated. They are not reference docs.

These rules adjust the global `unslop` and `clear-technical-writing` skills for blog posts. Where they
disagree, this skill wins.

## Length comes first

Readers scan. A shorter page is easier to use, so cut before you polish.

- Run `scripts/check.py <post>/index.md` before and after each pass. It reports the prose word count,
  then flags long sentences, long paragraphs and banned punctuation.
- A long explainer should land near 1,800 words of prose, about 8 minutes of reading, not counting
  code, tables and figures. The script uses that target. Pass `--max-words N` for a shorter post. If a
  draft is well over, remove whole sentences and sections. Rewording rarely saves enough.
- A style pass must not make a post longer. If it adds words, cut elsewhere to make up for it.
- Cut these first:
  - Sentences that describe the post instead of saying something ("The rest of this part covers...").
  - Sections that repeat another section, such as tips that the recap repeats.
  - Asides outside the post's subject, even when they are about my own projects.
  - Points a figure or code block already makes.

## Structure

- Put the point in the first two paragraphs. The front matter `description` shows as the lead, so make
  it one plain sentence about what the reader gets.
- Keep paragraphs to one idea and one to four sentences. On the page, that is under about five lines.
- Start headings, paragraphs and bullets with the words that carry the meaning. A reader scanning the
  left edge should still get the gist.
- Use sentence-case headings that say what the section tells you. "Skills load only when needed" beats
  "Skills".
- Use a list for a set of items and a table for a comparison. Do not turn every paragraph into bullets.
- When list items each make a point and explain it, use the theme's point-list form: a bold lead, a
  blank line, then the detail indented under it. Keep the lead short enough to scan on its own. Leave
  terse reference lists, like a list of tools, as one line per item.
- A post with parts gets a short numbered list of them near the top, with links to the headings.
- If you rename a heading, update every `#anchor` link to it.

## Voice

Write the way the owner talks about this stuff. Use contractions. Use "I" for my own setup and
opinions, and "you" for the reader.

Have a view, and say it once:

> My rule is simple. If you need to read a lot to answer a little, use a subagent.

Keep the clarity rules from `clear-technical-writing`:

- Define a term or abbreviation the first time it appears.
- Name who does what. "The harness sends every tool result to the vendor", not "tool results are sent".
- Put a condition before the action. "If a server can return customer records, use only approved
  servers."
- Aim for sentences of 25 words or fewer, with one idea each.
- Use one name for one thing. If it is "the harness" in Part 1, it is still "the harness" in Part 3.

Keep the punctuation rules from `unslop`: no em dashes, no semicolons, no parentheses as asides, and no
colons joining two halves of a sentence. Colons before a list or code block are fine. Parentheses that
define an abbreviation, like "MCP (Model Context Protocol)", are fine.

Before and after:

> Before: The goal is not to build any of this. The goal is to get better results from the tools you
> already have.
>
> After: (cut, the intro already says this)

> Before: Tokens are priced three ways: input, cached input and output, and output usually costs several
> times more than input.
>
> After: Output usually costs several times more than input.

## Keep posts timeless

- Leave out model names, prices, plan limits, version numbers, release dates, and app-specific setting
  names or file paths. Explain the idea and give at most one generic example.
- Name the kind of system, not the product: "your ticket system" or "your CRM". Name a product only
  when it is the example the post is built on, or it is one of my own projects.
- If a dated fact seems essential, ask the owner before keeping it.

## Figures, links and code

- Draw every diagram with the theme shortcodes `stack`, `ctx`, `svg` or `tokens`. The rules are in
  `themes/buffer/README.md` under "Diagrams". Do not hand-write figure HTML.
- Captions and stack notes follow the same writing rules as the prose.
- Check each figure at desktop width and at about 390px, in light and dark, before calling it done.
- Write plain Markdown links. The theme opens off-site links in a new tab, so do not add HTML for that.
- Keep code blocks, commands and file names exact. Give a code block a `{title="..."}` when the tab
  name helps.

## Done when

- `scripts/check.py` shows no flags, or each remaining flag is a deliberate choice.
- The word count is at or below the target, or the owner agreed to the length.
- Every `#anchor` link resolves. The dev server at http://localhost:5000 rebuilt without errors.
- The post stays `draft: true` until the owner decides to publish it.
