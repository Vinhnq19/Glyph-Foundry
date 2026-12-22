"""Mirror the Google GDD sheet and One Sheet doc into docs/ (one way: Google -> local).

Both files must stay shared as "anyone with the link: viewer". Files are rewritten
only when their content changes. On failure the old copies stay and SYNC_ERROR.txt appears.
"""
import io
import re
import sys
import time
import urllib.request
from pathlib import Path

import openpyxl

SHEET = "https://docs.google.com/spreadsheets/d/1mFWqDy--MxksoIG4B_GxxL5z0N75Hy61AoCVVt6FUI0/export?format=xlsx"
DOC = "https://docs.google.com/document/d/19UxtJCzEyX3kPsQpRq9g8RZxrKbfcYmn41Pm8OgrQPE/export?format=md"
DOCS = Path(__file__).resolve().parent
GDD = DOCS / "gdd"  # generated: .tsv files here that match no tab are removed
ERROR = DOCS / "SYNC_ERROR.txt"


def fetch(url):
    with urllib.request.urlopen(url, timeout=30) as r:
        if r.headers.get_content_type() == "text/html":  # sign-in or error page, not an export
            raise RuntimeError("Google returned a web page: is link sharing still on?")
        return r.read()


def cell_text(value, is_formula):
    if value is None:
        return ""
    if isinstance(value, float):
        value = f"{value:.6g}"
    text = re.sub(r"\s*\n\s*", " / ", str(value).strip()).replace("\t", " ")
    return "=" + text if is_formula else text


def sheet_to_tsv(values, formulas):
    """Header line has column letters, each row starts with its real row number."""
    rows = []
    for vrow, frow in zip(values.iter_rows(), formulas.iter_rows()):
        cells = [cell_text(v.value, f.data_type == "f") for v, f in zip(vrow, frow)]
        if any(cells):
            rows.append((vrow[0].row, cells))
    if not rows:
        return ""
    used = [i for i in range(len(rows[0][1])) if any(c[i] for _, c in rows)]
    lines = ["\t".join(["#"] + [openpyxl.utils.get_column_letter(i + 1) for i in used])]
    lines += ["\t".join([str(n)] + [c[i] for i in used]).rstrip() for n, c in rows]
    return "\n".join(lines) + "\n"


def clean_markdown(text):
    text = re.sub(r"^\[image\d+\]: <data:.*$", "", text, flags=re.M)  # embedded pictures
    text = text.replace("**", "")
    text = re.sub(r"\\([\\`*_{}\[\]()#+\-.!|>~=<&])", r"\1", text)
    text = re.sub(r"[ \t]+$", "", text, flags=re.M)
    return re.sub(r"\n{2,}", "\n", text).strip() + "\n"


def main():
    sheet = fetch(SHEET)
    doc = fetch(DOC)
    values = openpyxl.load_workbook(io.BytesIO(sheet), data_only=True)
    formulas = openpyxl.load_workbook(io.BytesIO(sheet))

    out = {DOCS / "one-sheet.md": clean_markdown(doc.decode("utf-8-sig"))}
    for ws in values.worksheets:
        tsv = sheet_to_tsv(ws, formulas[ws.title])
        if tsv:
            out[GDD / (re.sub(r'[<>:"/\\|?*]', "_", ws.title) + ".tsv")] = tsv

    GDD.mkdir(exist_ok=True)
    changed = []
    for path, text in out.items():
        if not path.exists() or path.read_text("utf-8") != text:
            path.write_text(text, "utf-8", newline="\n")
            changed.append(path.name)
    for old in GDD.glob("*.tsv"):
        if old not in out:
            old.unlink()
            changed.append(f"-{old.name}")
    ERROR.unlink(missing_ok=True)
    return changed


if __name__ == "__main__":
    try:
        result = main()
    except Exception as e:
        ERROR.write_text(f"{time.strftime('%Y-%m-%d %H:%M')} sync failed, docs/ may be stale: {e}\n", "utf-8")
        if sys.stderr:
            print(e, file=sys.stderr)
        sys.exit(1)
    if sys.stdout:  # pythonw has no console
        print("changed:", ", ".join(result) or "nothing")
