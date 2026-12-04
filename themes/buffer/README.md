# Buffer

An editor-inspired Hugo theme in the Nulifyer Gruvbox palette (light and dark), built for this site:
a profile home page with a GitHub contribution graph, posts, and GitHub projects.

No external requests: one font (JetBrains Mono) is self-hosted and fingerprinted, icons are an inline
Lucide sprite, and there is one stylesheet and one deferred script. Text colour pairs meet WCAG AA.

## Site configuration

```toml
theme = "buffer"
enableRobotsTXT = true

[outputs]
  home = ["HTML", "RSS", "JSON"]   # JSON powers the header search

[markup.highlight]
  noClasses = false                # the theme ships Gruvbox code colours

[params]
  description = "..."              # meta description, feeds, link previews
  intro = "..."                    # line under your name on the home page
  author = "you"                   # footer, schema.org Person
  avatar = "me.png"                # asset path; cropped square automatically
  mainSections = ["posts"]         # what counts as posts (home, RSS)
  [params.github]
    user = "you"                   # contribution graph source
  [[params.social]]
    name = "github"
    label = "github.com/you"
    url = "https://github.com/you"
    icon = "github"                # any icon id from layouts/_partials/icons.html

[[menu.main]]
  name = "posts"
  url = "/posts/"
  params = { icon = "file-text" }
```

Optional site assets: `assets/og/base.png` (1200x630 background for generated link-preview cards).

## Writing

Front matter: `title`, `date`, `description` (shown as the lead and used for previews), `draft`,
and optionally `images: [cover.png]` to override the generated preview card.

Markdown extras:

- GitHub alerts: `> [!NOTE]`, `> [!TIP]`, `> [!IMPORTANT]`, `> [!WARNING]`, `> [!CAUTION]`
- Code blocks become editor panes with a copy button; multi-line blocks get line numbers.
  Name the tab with a title: ```` ```go {title="main.go"} ````
- Headings get a `#` link on hover.
- Point lists: write an item as a bold lead, a blank line, then the detail indented under it. The lead
  reads as the item and the detail shows smaller and muted beneath it.

  ```md
  1. **New task, new chat.**

     Old history costs you on every turn.
  ```

## Diagrams

Every diagram goes through one of four shortcodes. All four render inside the same frame
(`_partials/fig.html`): a pane like a code block, with a title tab, the figure, and an optional caption bar.
Don't hand-write figure HTML in a post; extend a shortcode instead, so every post's figures match.

```md
{{</* stack title="three layers" caption="Optional caption." */>}}
your machine | Harness | The program you open. | aqua
cloud | Model API | Runs the model. | purple
{{</* /stack */>}}

{{</* ctx title="context window" */>}}
Start     | setup:3; free:7:free
Long chat | setup:3; history:7:blue
{{</* /ctx */>}}

{{</* svg src="agent-loop.svg" title="agent loop" caption="..." */>}}

{{</* tokens title="one prompt" */>}}Add| retries| to| fetch|In|voices{{</* /tokens */>}}
```

- **stack**: boxes joined top to bottom (layers, stages, tiers). Line: `tag | title | note | tone`. Add
  `layout="grid"` for a set of peers, like a list of tools: cards two per row (`cols="3"` for more), with
  no connectors. Below 480px a two-column grid drops to one column and a wider one to two smaller
  columns. Leave the tag empty when the tone already groups the cards.
- **ctx**: proportional bars. Line: `Label | text:weight[:tone]; ...`. Every row shares one scale (the
  largest row total), so equal weights line up exactly. Labels sit inside the segments; when the figure
  is narrower than 480px they move to a legend under each bar.
- **svg**: a hand-drawn SVG from the page bundle, inlined so it follows the theme. Only for diagrams the
  other shortcodes can't express (loops, branches).
- **tokens**: text split into tokens, with word, token and character counts. Words are runs of letters
  and digits, so a path splits at its slashes and dots, but a camelCase identifier counts as one. Separate tokens with `|` and keep
  their spaces, since a leading space belongs to its token. Copy the split from a real tokenizer rather
  than guessing. The chips use two neutral shades, not tones.

Shared rules, so figures stay consistent and aligned:

- **Tones** are `aqua`, `blue`, `green`, `purple`, `yellow`, `red`, `muted`, plus `free` (an empty
  dashed slot) in `ctx`. Within a post, a tone means one thing (for example aqua = your machine) in every
  figure, and the prose says what the colours mean.
- **Text** is mono at three sizes: 14px text, 12px small/muted, 11px uppercase labels.
- **Alignment**: figures span the prose column, and their content starts on the frame's 16px inner
  edge. Nothing is centred. Connectors in `stack` sit on the text column.
- **SVG drawing**: set `width`/`height` to the viewBox size so 1 unit = 1 CSS px (text then matches
  the HTML figures), put every coordinate on an 8px grid, and wrap the drawing in
  `<g transform="translate(.5 .5)">` so 1px strokes stay crisp. Use only the theme classes: nodes
  `<rect class="n tone-*">` (no tone = neutral), areas `<rect class="zone tone-*">`, lines
  `<path class="ln">` (add `ln-dash` for dashed), arrowheads `<path class="ah">` in a marker, and text
  classes `t-b` (bold), `t-s` (small), `t-k` (label). Keep it at most 448px wide so it fits a phone
  without much scaling, and give it a `<title>` and `<desc>`.
- **Check** each figure at desktop width and at about 390px, in light and dark, before publishing.

## Projects

`layouts/projects/` renders the project pages a content adapter creates (see this site's
`content/projects/_content.gotmpl`). Expected page params: `description`, `repo_url`, `full_name`,
`default_branch`, `homepage`, `language`, `stars`, `topics`, `icon_url`, `pinned_rank` (0 = not pinned).
`data/languages.yaml` maps GitHub languages to a palette hue and a logo in `assets/icons/languages.svg`
(a cached external sprite). Languages without a logo show a generic code icon.

## Licences

Font: JetBrains Mono NL 2.304 (SIL OFL 1.1); the licence is in `assets/fonts/`. The woff2 files are subset to
Latin plus common punctuation, arrows and box drawing; the TTFs are used only at build time for link-preview cards.
Icons: Lucide (ISC). Language logos: Simple Icons (CC0 1.0), C# and PowerShell from Devicon (MIT);
the brands themselves belong to their owners.
