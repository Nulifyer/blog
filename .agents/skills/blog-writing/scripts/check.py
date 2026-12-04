#!/usr/bin/env python3
"""Report the prose word count of a blog post and flag lines that break the writing rules.

Usage: check.py content/posts/<slug>/index.md [--max-words N]

Code blocks, tables, shortcodes and link targets are ignored. Figure captions and stack notes are
checked for punctuation only. Exits 1 when anything is flagged.
"""
import re
import sys

SENTENCE_MAX = 25
PARAGRAPH_MAX = 4

args = sys.argv[1:]
if not args or args[0].startswith("-"):
    sys.exit(__doc__)
path = args[0]
max_words = int(args[args.index("--max-words") + 1]) if "--max-words" in args else 1800

text = open(path, encoding="utf-8").read()
front, body = "", text
if text.startswith("---"):
    _, front, body = text.split("---", 2)

flags = []


def flag(kind, line, detail):
    flags.append(f"{line:>4}  {kind:<14} {detail}")


def line_of(offset):
    return text.count("\n", 0, len(text) - len(body) + offset) + 1


# Front matter: the description is the lead.
m = re.search(r'^description:\s*"(.*)"\s*$', front, re.M)
if m:
    d = m.group(1)
    if re.search(r"\w: \w", d):
        flag("colon", 1, "description joins two halves with a colon")

# Strip parts that are not prose, keeping line numbers by blanking instead of deleting.
def blank(match):
    return re.sub(r"[^\n]", " ", match.group(0))

prose = re.sub(r"```.*?```", blank, body, flags=re.S)
captions = [(line_of(m.start()), m.group(1)) for m in re.finditer(r'caption="([^"]*)"', prose)]
prose = re.sub(r"\{\{<\s*(stack|ctx|tokens)\b.*?\{\{<\s*/\1\s*>\}\}", blank, prose, flags=re.S)
prose = re.sub(r"\{\{<.*?>\}\}", blank, prose, flags=re.S)
prose = re.sub(r"^\|.*$", blank, prose, flags=re.M)
prose = re.sub(r"!\[[^\]]*\]\([^)]*\)", blank, prose)  # images: alt text is not prose
prose = re.sub(r"\]\([^)]*\)", "]", prose)
prose = re.sub(r"`[^`\n]*`", "code", prose)

for n, c in captions:
    for ch, name in (("—", "em dash"), (";", "semicolon")):
        if ch in c:
            flag(name, n, f'caption: "{c}"')

# Headings: sentence case means no capitalised word after the first, apart from acronyms and names.
for m in re.finditer(r"^(#{2,6})\s+(.*)$", prose, re.M):
    words = re.findall(r"[A-Za-z][\w'-]*", m.group(2))
    caps = [w for w in words[1:] if w[0].isupper() and not w.isupper() and w not in ("I",)]
    if len(caps) >= 2:
        flag("title case", line_of(m.start()), m.group(2))

# Punctuation, line by line.
for i, line in enumerate(prose.splitlines()):
    n = line_of(sum(len(l) + 1 for l in prose.splitlines()[:i]))
    if line.lstrip().startswith("#"):
        continue
    if "—" in line or " – " in line or " - " in line:
        flag("dash", n, line.strip()[:90])
    if ";" in line:
        flag("semicolon", n, line.strip()[:90])
    for m in re.finditer(r"(\S*)\s*\(([^)]*)\)", line):
        before, inner = m.group(1), m.group(2).strip()
        # An abbreviation and its expansion may use parentheses: "a CLI (command-line interface)"
        # or "command-line interface (CLI)". Anything else is an aside.
        if re.fullmatch(r"[A-Z]{2,}s?", inner) or re.fullmatch(r"[A-Z]{2,}s?", before):
            continue
        flag("parentheses", n, f"({inner})")
    if re.search(r"[a-z]: [a-z]", line) and not line.rstrip().endswith(":"):
        flag("colon", n, line.strip()[:90])

# Sentences and paragraphs.
words_total = 0
offset = 0
for para in re.split(r"\n\s*\n", prose):
    start = prose.find(para, offset)
    offset = start + len(para)
    flat = " ".join(para.split())
    if not flat or flat.startswith("#"):
        continue
    flat = re.sub(r"^>\s*(\[!\w+\]\s*)?", "", flat)
    words_total += len(re.findall(r"\w[\w'.-]*", flat))
    items = re.split(r"\s(?=(?:[-*]|\d+\.)\s)", flat) if re.match(r"([-*]|\d+\.)\s", flat) else [flat]
    for item in items:
        item = re.sub(r"^([-*]|\d+\.)\s+", "", item)
        sentences = [s for s in re.split(r"(?<=[.!?])\s+(?=[A-Z\"*`])", item) if s.strip()]
        if item is flat and len(sentences) > PARAGRAPH_MAX:
            flag("long para", line_of(start), f"{len(sentences)} sentences: {flat[:60]}...")
        for s in sentences:
            n = len(s.split())
            if n > SENTENCE_MAX:
                flag("long sentence", line_of(start), f"{n} words: {s[:70]}...")

print(f"{path}: {words_total} words of prose (target {max_words}), about {round(words_total / 230)} min")
if words_total > max_words:
    flag("length", 0, f"{words_total - max_words} words over the target")
for f in sorted(flags):
    print(f)
sys.exit(1 if flags else 0)
