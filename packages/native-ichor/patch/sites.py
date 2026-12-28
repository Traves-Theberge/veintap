"""Gives ichor's `@caller` parameters an ordinary default, as Blood 0.0.25 doesn't fill them."""
import pathlib, re, sys

MARK = re.compile(r",?\s*@caller site: std\.Site")

def parameters(text):
    out, depth, start = [], 0, 0
    for at, char in enumerate(text):
        if char in "([{<": depth += 1
        elif char in ")]}": depth -= 1
        elif char == ">" and text[at - 1] not in "-=": depth -= 1
        elif char == "," and depth == 0:
            out.append(text[start:at].strip()); start = at + 1
    last = text[start:].strip()
    return out + [last] if last else out

def rewrite(line):
    found = MARK.search(line)
    if not found or "fn " not in line: return line
    end = line.index(")", found.end() - 1)
    depth, at = 1, end - 1
    while True:
        if line[at] == ")": depth += 1
        elif line[at] == "(":
            depth -= 1
            if depth == 0: break
        at -= 1
    params = [each for each in parameters(line[at + 1:end]) if "@caller" not in each]
    site = "site: ichor.Site = ichor.Site { raw: 0 }"
    is_closure = params and "->" in params[-1] and "=" not in params[-1].split("->")[0]
    params.insert(len(params) - 1 if is_closure else len(params), site)
    return line[:at + 1] + ", ".join(params) + line[end:]

for path in pathlib.Path(sys.argv[1]).rglob("*.blood"):
    text = path.read_text(encoding="utf-8")
    if "std.Site" not in text and "namespace std" not in text: continue
    if path.name == "site.blood":
        text = "namespace ichor\n\n@derive(Copy)\npub struct Site { pub raw: u64 }\n"
    text = "\n".join(rewrite(line) for line in text.split("\n")).replace("std.Site", "ichor.Site")
    path.write_text(text, encoding="utf-8")
