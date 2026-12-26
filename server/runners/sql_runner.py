import sqlite3
import sys


def split_statements_with_lines(sql_text: str) -> list[tuple[int, str]]:
    statements: list[tuple[int, str]] = []
    buf: list[str] = []
    start_line: int | None = None
    line_no = 1
    i = 0
    n = len(sql_text)
    in_single = False
    in_double = False
    in_line_comment = False
    in_block_comment = False

    while i < n:
        ch = sql_text[i]
        nxt = sql_text[i + 1] if i + 1 < n else ""

        if in_line_comment:
            buf.append(ch)
            if ch == "\n":
                in_line_comment = False
                line_no += 1
            i += 1
            continue

        if in_block_comment:
            buf.append(ch)
            if ch == "\n":
                line_no += 1
            elif ch == "*" and nxt == "/":
                buf.append(nxt)
                in_block_comment = False
                i += 2
                continue
            i += 1
            continue

        if in_single:
            buf.append(ch)
            if ch == "\n":
                line_no += 1
            elif ch == "'" and nxt == "'":
                buf.append(nxt)
                i += 2
                continue
            elif ch == "'":
                in_single = False
            i += 1
            continue

        if in_double:
            buf.append(ch)
            if ch == "\n":
                line_no += 1
            elif ch == '"' and nxt == '"':
                buf.append(nxt)
                i += 2
                continue
            elif ch == '"':
                in_double = False
            i += 1
            continue

        if ch == "-" and nxt == "-":
            buf.append(ch)
            buf.append(nxt)
            in_line_comment = True
            i += 2
            continue

        if ch == "/" and nxt == "*":
            buf.append(ch)
            buf.append(nxt)
            in_block_comment = True
            i += 2
            continue

        if ch == "'":
            if start_line is None:
                start_line = line_no
            buf.append(ch)
            in_single = True
            i += 1
            continue

        if ch == '"':
            if start_line is None:
                start_line = line_no
            buf.append(ch)
            in_double = True
            i += 1
            continue

        if ch == ";":
            buf.append(ch)
            stmt = "".join(buf).strip()
            if stmt and stmt != ";":
                statements.append((start_line or line_no, stmt))
            buf = []
            start_line = None
            i += 1
            continue

        if not ch.isspace() and start_line is None:
            start_line = line_no
        if ch == "\n":
            line_no += 1
        buf.append(ch)
        i += 1

    remainder = "".join(buf).strip()
    if remainder:
        non_comment = [
            ln for ln in remainder.splitlines() if ln.strip() and not ln.lstrip().startswith("--")
        ]
        if non_comment:
            statements.append((start_line or line_no, remainder))

    return statements


def format_table(headers: list[str], rows: list[tuple]) -> str:
    str_rows = [[("NULL" if cell is None else str(cell)) for cell in row] for row in rows]
    widths = [len(h) for h in headers]
    for row in str_rows:
        for idx, cell in enumerate(row):
            if len(cell) > widths[idx]:
                widths[idx] = len(cell)

    header_line = " | ".join(headers[i].ljust(widths[i]) for i in range(len(headers)))
    sep_line = "-+-".join("-" * widths[i] for i in range(len(headers)))
    body_lines = [
        " | ".join(row[i].ljust(widths[i]) for i in range(len(headers))) for row in str_rows
    ]
    return "\n".join([header_line, sep_line, *body_lines])


def main() -> int:
    if len(sys.argv) < 2:
        print("Missing SQL source file.", file=sys.stderr)
        return 1

    with open(sys.argv[1], "r", encoding="utf-8") as fh:
        sql_script = fh.read()

    stdin_sql = sys.stdin.read().strip()

    conn = sqlite3.connect(":memory:")
    cursor = conn.cursor()
    outputs: list[str] = []

    try:
        if stdin_sql:
            for line_no, stmt in split_statements_with_lines(stdin_sql):
                cursor.execute(stmt)

        for line_no, stmt in split_statements_with_lines(sql_script):
            try:
                cursor.execute(stmt)
            except sqlite3.Error as exc:
                print(f"main.sql:{line_no}: SQLite error: {exc}", file=sys.stderr)
                return 1

            if cursor.description is not None:
                headers = [col[0] for col in cursor.description]
                rows = cursor.fetchall()
                outputs.append(format_table(headers, rows))

        if outputs:
            print("\n\n".join(outputs))
        return 0
    except sqlite3.Error as exc:
        print(f"main.sql:1: SQLite error: {exc}", file=sys.stderr)
        return 1
    finally:
        conn.close()


if __name__ == "__main__":
    raise SystemExit(main())
