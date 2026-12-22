#!/usr/bin/env python3
"""Condense Claude Code and Antigravity transcripts of one project into a redacted dream digest.

Reads:
  Claude Code   ~/.claude/projects/<folder>/*.jsonl (plus this project's worktree folders).
                Only top-level files, so subagent transcripts are left out.
  Antigravity   ~/.gemini/{antigravity,antigravity-ide}/brain/*/.system_generated/logs/transcript.jsonl
                for conversations whose tool calls touched the project.

Every turn carries an anchor (<session8>:L<line>, Antigravity ones start with "ag:").
All text is redacted locally, before it is clipped. Standard library only.
"""
import argparse
import datetime as dt
import glob
import json
import os
import re
import sys
import unicodedata

CLAUDE_PROJECTS = os.path.join("~", ".claude", "projects")
ANTIGRAVITY_ROOTS = [os.path.join("~", ".gemini", n, "brain") for n in ("antigravity", "antigravity-ide")]
DREAM_LOG = os.path.join(".claude", "memory", "local", "dream-log.md")

SECRET_WORD = r"(?:password|passwd|pwd|secret|token|api[_-]?key|authorization|mật khẩu)"
REDACT = [
    (re.compile(r"-----BEGIN [A-Z ]*PRIVATE KEY[A-Z ]*-----.*?(?:-----END [A-Z ]*PRIVATE KEY[A-Z ]*-----|\Z)", re.S), "<private-key>"),
    (re.compile(r"(?i)\bbearer\s+[A-Za-z0-9._~+/=-]{8,}"), "Bearer <redacted>"),
    (re.compile(r"sk-ant-[A-Za-z0-9_-]+"), "<key>"),
    (re.compile(r"sk-[A-Za-z0-9_-]{16,}"), "<key>"),
    (re.compile(r"github_pat_[A-Za-z0-9_]{20,}"), "<token>"),
    (re.compile(r"gh[pousr]_[A-Za-z0-9]{20,}"), "<token>"),
    (re.compile(r"AKIA[0-9A-Z]{16}"), "<aws-key>"),
    (re.compile(r"AIza[0-9A-Za-z_-]{30,}"), "<google-key>"),
    (re.compile(r"eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}"), "<jwt>"),
    # quoted JSON or dict, also when the quotes are backslash-escaped
    (re.compile(r"(?i)(" + SECRET_WORD + r"""[\w-]*\\*["']\s*[:=]\s*)(\\*["'])[^\r\n]*?(?=(?<!\\)\2|[\r\n]|\Z)"""), r"\1\2<redacted>"),
    (re.compile(r"(?i)(" + SECRET_WORD + r"""[\w-]*)\s*[:=]\s*(?!\\*["']?<)(?:"[^"\r\n]*"|'[^'\r\n]*'|\S+)"""), r"\1=<redacted>"),
    (re.compile(r"[\w.+-]+@[\w-]+\.[\w.-]+"), "<email>"),
    (re.compile(r"\b[A-Fa-f0-9]{40,}\b"), "<hex>"),
]

CORRECTION = re.compile(
    r"\b(?:không phải|ko phải|k phải|khong phai|ko phai|k phai|sai rồi|sai roi|sai|nhầm|chưa đúng|không đúng|"
    r"khong dung roi|đừng|dừng lại|làm lại|lam lai|sửa lại|sua lai|vẫn lỗi|van loi|vẫn bị|lại bị|"
    r"dung lam(?!\s+(?:gi|viec|mau|nen)\b)|tôi đã nói|đã bảo|bảo rồi|why did|that's wrong|not what i|"
    r"revert|hoàn tác|undo)\b",
    re.I,
)
# Text that reaches the transcript as a "user" message but was not typed by the user.
MACHINE = re.compile(
    r"^\s*(?:<(?:task-notification|side-sessions-event|ci-monitor-event|scheduled-task|local-command-|bash-(?:input|stdout|stderr))"
    r"|\[SYSTEM NOTIFICATION|\[Request interrupted|\[Subagent hand-back|Another Claude session sent a message"
    r"|Base directory for this skill|This session is being continued|Caveat:)",
    re.I,
)
INJECTED_TAGS = re.compile(
    r"<(system-reminder|ide_opened_file|ide_selection|local-command-caveat|ADDITIONAL_METADATA|USER_SETTINGS_CHANGE)\b[^>]*>"
    r".*?</\1>",
    re.S,
)
PASTED = re.compile(r"<pasted_content\b[^>]*>.*?</pasted_content[^>]*>", re.S)
COMMAND_NAME = re.compile(r"<command-name>\s*(.*?)\s*</command-name>", re.S)
COMMAND_ARGS = re.compile(r"<command-args>(.*?)</command-args>", re.S)
USER_REQUEST = re.compile(r"<USER_REQUEST>\s*(.*?)\s*</USER_REQUEST>", re.S)
EXIT_CODE = re.compile(r"(?:exited with|exit) code:? ([1-9]\d*)", re.I)
DIALOG_SKIPPED = re.compile(r"doesn't want to|rejected|dismissed|declined|did not answer|didn't answer", re.I)
EDIT_TOOLS = {"Edit", "Write", "MultiEdit", "NotebookEdit"}
AG_EDIT_TOOLS = {"edit_file", "write_file", "write_to_file", "replace_file_content", "multi_replace_file_content"}
AG_PATH_ARGS = ("Path", "AbsolutePath", "TargetFile", "SearchPath", "DirectoryPath", "Cwd", "ScriptPath")


def redact(text):
    for pattern, repl in REDACT:
        text = pattern.sub(repl, text)
    return text


def clean(text, n):
    """Redact first, then flatten and clip, so a cut never leaves half a secret unmatched."""
    text = " ".join(redact(str(text)).split())
    return text if len(text) <= n else text[: n - 1] + "…"


def read_jsonl(path):
    try:
        with open(path, encoding="utf-8", errors="replace") as fh:
            for n, raw in enumerate(fh, 1):
                try:
                    entry = json.loads(raw)
                except (ValueError, RecursionError):
                    continue
                if isinstance(entry, dict):
                    yield n, entry
    except OSError:
        return


def local_time(iso):
    try:
        parsed = dt.datetime.fromisoformat(str(iso).strip().replace("Z", "+00:00"))
        return parsed.astimezone() if parsed.tzinfo else parsed
    except (ValueError, OverflowError, OSError):
        return None


def modified_since(path, since):
    try:
        return dt.date.fromtimestamp(os.path.getmtime(path)).isoformat() >= since
    except (OSError, ValueError, OverflowError):
        return False


def text_of(content):
    if isinstance(content, str):
        return content
    if isinstance(content, list):
        return "\n".join(str(b.get("text", "")) for b in content if isinstance(b, dict) and b.get("type") == "text")
    return ""


def typed_text(raw):
    """Return what the user typed, or "" when the message is machine-made."""
    text = INJECTED_TAGS.sub(" ", raw).strip()
    if text.startswith(("<command-name>", "<command-message>")):
        name = COMMAND_NAME.search(text)
        if not name:
            return ""
        args = COMMAND_ARGS.search(text)
        return f"/{name.group(1).lstrip('/')} {args.group(1).strip() if args else ''}".strip()
    return "" if MACHINE.match(text) else text


def new_turn(anchor, when, text):
    typed_only = unicodedata.normalize("NFC", PASTED.sub(" ", text))
    return dict(
        anchor=anchor,
        time=when.strftime("%Y-%m-%d %H:%M"),
        prompt=clean(text, 600),
        skills=[],
        edits=[],
        errors=[],
        answers=[],
        correction=bool(CORRECTION.search(typed_only)),
        end="",
    )


def add_unique(items, value):
    if value and value not in items:
        items.append(value)


def dialog_answers(result, block, call):
    """(question, answer, free text) for each answer in an AskUserQuestion result."""
    if not isinstance(result, dict) or "answers" not in result:
        text = text_of(block.get("content")) or str(block.get("content") or "")
        if not text.strip() or DIALOG_SKIPPED.search(text):
            return []
        return [("(dialog)", text, text)]
    answers = result.get("answers") if isinstance(result.get("answers"), dict) else {}
    notes = result.get("annotations") if isinstance(result.get("annotations"), dict) else {}
    labels = {
        str(option.get("label"))
        for question in call.get("questions") or [] if isinstance(question, dict)
        for option in question.get("options") or [] if isinstance(option, dict)
    }
    found = []
    for question in list(answers) + [q for q in notes if q not in answers]:
        value = answers.get(question)
        value = ", ".join(map(str, value)) if isinstance(value, list) else str(value or "")
        note = notes.get(question)
        note = str(note.get("notes") or "") if isinstance(note, dict) else ""
        answer = f"{value} (note - {note})" if note else value
        if answer.strip():
            # an option label was written by the assistant, so only other text is the owner's wording
            free = note if value in labels else f"{value}\n{note}"
            found.append((question, answer, free))
    return found


def parse_claude(path, since, seen):
    sid = os.path.basename(path)[:8]
    title, turns, cur, tool_names, dialogs = "", [], None, {}, {}
    for n, e in read_jsonl(path):
        kind = e.get("type")
        if kind in ("custom-title", "ai-title"):
            title = e.get("customTitle") or e.get("aiTitle") or title
            continue
        if e.get("isSidechain") or e.get("isMeta"):
            continue
        # Resumed and forked sessions copy earlier entries; count each one once.
        uid = e.get("uuid")
        if uid:
            if uid in seen:
                continue
            seen.add(uid)
        message = e.get("message") if isinstance(e.get("message"), dict) else {}
        content = message.get("content")
        blocks = [b for b in content if isinstance(b, dict)] if isinstance(content, list) else []

        raw, origin = None, None
        if kind == "user":
            results = [b for b in blocks if b.get("type") == "tool_result"]
            for b in results:
                if cur and b.get("is_error") and b.get("tool_use_id") not in dialogs:
                    name = tool_names.get(b.get("tool_use_id"), "tool")
                    cur["errors"].append(f"{sid}:L{n} {clean(name + ' - ' + text_of(b.get('content')), 220)}")
                elif cur and b.get("tool_use_id") in dialogs:
                    call = dialogs[b.get("tool_use_id")]
                    for question, answer, free in dialog_answers(e.get("toolUseResult"), b, call):
                        line = f"{clean(question, 140)} -> {clean(answer, 160)}"
                        cur["answers"].append(f"{sid}:L{n}: {line}")
                        if CORRECTION.search(unicodedata.normalize("NFC", free)):
                            cur["correction"] = True
            if results or e.get("isCompactSummary") or e.get("isVisibleInTranscriptOnly"):
                continue
            raw, origin = text_of(content), e.get("origin")
        elif kind == "attachment":
            # a message typed while Claude was still working
            a = e.get("attachment") if isinstance(e.get("attachment"), dict) else {}
            if a.get("type") != "queued_command" or a.get("commandMode") != "prompt" or a.get("isMeta"):
                continue
            raw, origin = text_of(a.get("prompt")), a.get("origin")
        elif kind == "assistant":
            if not cur:
                continue
            for b in blocks:
                if b.get("type") == "tool_use":
                    name, args = str(b.get("name", "")), b.get("input") if isinstance(b.get("input"), dict) else {}
                    tool_names[b.get("id")] = name
                    if name == "AskUserQuestion":
                        dialogs[b.get("id")] = args
                    if name == "Skill":
                        add_unique(cur["skills"], clean(args.get("skill", ""), 80))
                    elif name in EDIT_TOOLS:
                        target = str(args.get("file_path") or args.get("notebook_path") or "")
                        add_unique(cur["edits"], clean(re.split(r"[\\/]", target)[-1], 80))
                elif b.get("type") == "text" and str(b.get("text", "")).strip():
                    cur["end"] = b["text"]
            continue
        else:
            continue

        if isinstance(origin, dict) and origin.get("kind") not in (None, "human", "user"):
            continue
        text = typed_text(raw)
        if not text:
            continue
        when = local_time(e.get("timestamp"))
        if not when or when.date().isoformat() < since:
            cur = None
            continue
        cur = new_turn(f"{sid}:L{n}", when, text)
        turns.append(cur)
    return sid, title, turns


def claude_files(project):
    folder = re.sub(r"[^A-Za-z0-9]", "-", project).lower()
    root = os.path.expanduser(CLAUDE_PROJECTS)
    if not os.path.isdir(root):
        return []
    paths = []
    for name in os.listdir(root):
        low = name.lower()
        if low == folder or low.startswith(folder + "--claude-worktrees-"):
            paths.extend(glob.glob(os.path.join(glob.escape(os.path.join(root, name)), "*.jsonl")))
    # oldest first, so a copied entry is credited to the session that wrote it
    return sorted(paths, key=lambda p: (os.path.getmtime(p), p))


def unquote(value):
    if not isinstance(value, str):
        return ""
    s = value.strip()
    if len(s) >= 2 and s[0] == s[-1] == '"':
        try:
            decoded = json.loads(s)
            if isinstance(decoded, str):
                return decoded
        except ValueError:
            pass
    return s


def norm_path(path):
    return re.sub(r"^file:/+", "", path.replace("\\", "/")).rstrip("/").lower()


def ag_calls(entry):
    for call in entry.get("tool_calls") or []:
        if isinstance(call, dict):
            yield str(call.get("name", "")), call.get("args") if isinstance(call.get("args"), dict) else {}


def ag_touches_project(path, project_norm):
    inside = re.compile(re.escape(project_norm) + r"""(?=$|[/\s"'])""")
    for _, e in read_jsonl(path):
        for _, args in ag_calls(e):
            for key in AG_PATH_ARGS:
                value = norm_path(unquote(args.get(key)))
                if value == project_norm or value.startswith(project_norm + "/"):
                    return True
            if inside.search(norm_path(unquote(args.get("CommandLine")))):
                return True
    return False


def parse_antigravity(path, since):
    # .../<conversation>/.system_generated/logs/transcript.jsonl
    cid = os.path.basename(os.path.dirname(os.path.dirname(os.path.dirname(path))))[:8]
    turns, cur = [], None
    for n, e in read_jsonl(path):
        kind = e.get("type")
        if kind == "USER_INPUT":
            if (e.get("source") or "USER_EXPLICIT") != "USER_EXPLICIT":
                continue
            content = str(e.get("content") or "")
            request = USER_REQUEST.search(content)
            text = typed_text(request.group(1) if request else content)
            if not text:
                continue
            when = local_time(e.get("created_at"))
            if not when or when.date().isoformat() < since:
                cur = None
                continue
            cur = new_turn(f"ag:{cid}:L{n}", when, text)
            for ref in re.findall(r"@\[([^\]]+)\]", text):
                ref = ref.replace("\\", "/").rstrip("/")
                if "skills/" in ref:
                    add_unique(cur["skills"], clean(os.path.basename(ref), 80))
            turns.append(cur)
            continue
        if not cur:
            continue
        for name, args in ag_calls(e):
            target = unquote(args.get("Path") or args.get("AbsolutePath") or args.get("TargetFile")).replace("\\", "/")
            if name in ("read_file", "view_file") and target.lower().endswith("/skill.md"):
                add_unique(cur["skills"], clean(os.path.basename(os.path.dirname(target)), 80))
            elif name in AG_EDIT_TOOLS:
                add_unique(cur["edits"], clean(os.path.basename(target), 80))
        content = str(e.get("content") or "")
        if e.get("error") or kind == "ERROR_MESSAGE":
            cur["errors"].append(f"ag:{cid}:L{n} {clean(e.get('error') or content, 220)}")
        elif kind in ("GENERIC", "RUN_COMMAND") and EXIT_CODE.search(content[:600]):
            cur["errors"].append(f"ag:{cid}:L{n} {clean(content, 220)}")
        elif kind == "PLANNER_RESPONSE" and content.strip():
            cur["end"] = content
    return cid, turns


def format_session(header, turns):
    out = [header]
    for t in turns:
        out.append(f"### {t['anchor']} · {t['time']}")
        out.append(f"- prompt: {t['prompt']}")
        if t["correction"]:
            out.append("- FLAG possible correction")
        out.extend(f"- answered {answer}" for answer in t["answers"])
        if t["skills"]:
            out.append(f"- skills loaded: {', '.join(t['skills'])}")
        if t["edits"]:
            out.append(f"- edited: {', '.join(t['edits'][:12])}")
        out.extend(f"- tool error {err}" for err in t["errors"][:5])
        if len(t["errors"]) > 5:
            out.append(f"- ({len(t['errors']) - 5} more tool errors)")
        if t["end"]:
            out.append(f"- ended with: {clean(t['end'], 400)}")
    out.append("")
    return out


def default_since(project):
    try:
        with open(os.path.join(project, DREAM_LOG), encoding="utf-8", errors="replace") as fh:
            dates = re.findall(r"^## (\d{4}-\d{2}-\d{2})", fh.read(), re.M)
    except OSError:
        dates = []
    return max(dates) if dates else dt.date.today().isoformat()


def iso_date(value):
    try:
        return dt.date.fromisoformat(value).isoformat()
    except ValueError:
        raise argparse.ArgumentTypeError("use YYYY-MM-DD")


def main():
    ap = argparse.ArgumentParser(description="Build a redacted digest of recent agent sessions.")
    ap.add_argument("--project", default=os.getcwd(), help="project folder (default cwd)")
    ap.add_argument("--since", type=iso_date, help="YYYY-MM-DD, inclusive (default last dream date, else today)")
    ap.add_argument("--source", choices=("all", "claude", "antigravity"), default="all")
    ap.add_argument("--out", help="write the digest to this file instead of stdout")
    args = ap.parse_args()
    for stream in (sys.stdout, sys.stderr):
        stream.reconfigure(encoding="utf-8", errors="replace")

    project = os.path.abspath(args.project)
    since = args.since or default_since(project)
    body, days = [], []
    counts = {"Claude Code": [0, 0], "Antigravity": [0, 0]}  # sessions, turns

    def keep(source, header, turns):
        counts[source][0] += 1
        counts[source][1] += len(turns)
        days.extend(t["time"][:10] for t in turns)
        body.extend(format_session(header, turns))

    if args.source in ("all", "claude"):
        seen = set()
        for path in claude_files(project):
            if not modified_since(path, since):
                continue
            sid, title, turns = parse_claude(path, since, seen)
            if turns:
                keep("Claude Code", f"## [Claude Code] session {sid} - {clean(title, 100) or '(untitled)'} - {len(turns)} turns", turns)

    if args.source in ("all", "antigravity"):
        for root in ANTIGRAVITY_ROOTS:
            pattern = os.path.join(glob.escape(os.path.expanduser(root)), "*", ".system_generated", "logs", "transcript.jsonl")
            for path in sorted(glob.glob(pattern)):
                if not modified_since(path, since) or not ag_touches_project(path, norm_path(project)):
                    continue
                cid, turns = parse_antigravity(path, since)
                if turns:
                    keep("Antigravity", f"## [Antigravity] session {cid} - {len(turns)} turns", turns)

    detail = ", ".join(f"{name} {s} sessions/{t} turns" for name, (s, t) in counts.items())
    total = sum(t for _, t in counts.values())
    if total:
        sessions = sum(s for s, _ in counts.values())
        summary = f"{sessions} sessions, {total} turns ({detail}), {min(days)} to {max(days)}, since {since}"
    else:
        summary = f"no turns since {since} (source={args.source})"
        body = ["No turns found for this project and date range."]

    head = [f"# Dream digest - {os.path.basename(project)} - source={args.source}", summary, ""]
    text = "\n".join(head + body) + "\n"
    # lone surrogates can come out of JSON escapes and cannot be written as UTF-8
    text = text.encode("utf-8", "replace").decode("utf-8")
    if args.out:
        os.makedirs(os.path.dirname(os.path.abspath(args.out)), exist_ok=True)
        with open(args.out, "w", encoding="utf-8") as fh:
            fh.write(text)
        print(f"{summary} -> {args.out}")
    else:
        sys.stdout.write(text)
        print(summary, file=sys.stderr)


if __name__ == "__main__":
    main()
