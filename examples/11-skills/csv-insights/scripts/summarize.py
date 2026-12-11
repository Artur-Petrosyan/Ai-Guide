"""Revenue summary of a CSV of orders: by product, region and month, plus a Markdown report.

Usage: python summarize.py <orders.csv> <report.md>
Exit codes: 0 - done; 2 - bad input (the message says what to fix).
Standard library only: the API container has no network, so nothing can be installed there.
"""

import csv
import sys
from collections import defaultdict
from pathlib import Path

REQUIRED = ("date", "product", "region", "qty", "price")
# Rows per table in the report: five leaders fit a short answer, the total covers the rest.
TOP = 5


def fail(message: str) -> None:
    print(f"ERROR: {message}", file=sys.stderr)
    sys.exit(2)


def fmt(value: float) -> str:
    """1234567.0 -> '1,234,567'; keeps two decimals only when they are not zero."""
    return f"{value:,.0f}" if value == int(value) else f"{value:,.2f}"


def table(title: str, sums: dict, total: float, sort_by_key: bool = False) -> list:
    items = sorted(sums.items()) if sort_by_key else sorted(sums.items(), key=lambda kv: -kv[1])[:TOP]
    lines = [f"## {title}", "", "| | Revenue | Share |", "|---|---:|---:|"]
    lines += [f"| {name} | {fmt(v)} | {v / total:.0%} |" for name, v in items]
    return lines + [""]


def main(argv: list) -> None:
    # Product names can be non-ASCII; a Windows console may default to a legacy code page.
    sys.stdout.reconfigure(encoding="utf-8")
    sys.stderr.reconfigure(encoding="utf-8")
    if len(argv) != 3:
        fail("usage: python summarize.py <orders.csv> <report.md>")
    src, dst = Path(argv[1]), Path(argv[2])
    if not src.is_file():
        fail(f"file not found: {src}")

    with src.open(encoding="utf-8-sig", newline="") as f:
        rows = list(csv.reader(f))
    if not rows:
        fail(f"{src.name} is empty")
    header = [c.strip() for c in rows[0]]
    missing = [c for c in REQUIRED if c not in header]
    if missing:
        fail(f"missing columns: {', '.join(missing)}. Found: {', '.join(header) or '(none)'}. "
             "See references/columns.md for renames.")
    col = {name: header.index(name) for name in REQUIRED}

    sums = {"product": defaultdict(float), "region": defaultdict(float), "month": defaultdict(float)}
    skipped = []
    for line_no, row in enumerate(rows[1:], start=2):
        try:
            revenue = float(row[col["qty"]]) * float(row[col["price"]])
            month = row[col["date"]].strip()[:7]
        except (ValueError, IndexError):
            skipped.append(line_no)
            continue
        sums["product"][row[col["product"]].strip()] += revenue
        sums["region"][row[col["region"]].strip()] += revenue
        sums["month"][month] += revenue
    total = sum(sums["product"].values())
    if not total:
        fail("no rows with numeric qty and price")

    report = [f"# Revenue report: {src.name}", "",
              f"Rows: {len(rows) - 1 - len(skipped)}, total revenue: {fmt(total)}.", ""]
    report += table("By product", sums["product"], total)
    report += table("By region", sums["region"], total)
    report += table("By month", sums["month"], total, sort_by_key=True)
    if skipped:
        report.append(f"Skipped lines (not numbers): {', '.join(map(str, skipped[:20]))}")
    dst.parent.mkdir(parents=True, exist_ok=True)
    dst.write_text("\n".join(report) + "\n", encoding="utf-8", newline="\n")  # same bytes on any OS

    # Only this output reaches Claude's context: keep it short.
    lead_p = max(sums["product"].items(), key=lambda kv: kv[1])
    lead_r = max(sums["region"].items(), key=lambda kv: kv[1])
    months = sorted(sums["month"].items())
    print(f"rows: {len(rows) - 1 - len(skipped)}, skipped: {len(skipped)}, revenue: {fmt(total)}")
    print(f"top product: {lead_p[0]} {fmt(lead_p[1])}")
    print(f"top region: {lead_r[0]} {fmt(lead_r[1])}")
    print("by month: " + ", ".join(f"{m} {fmt(v)}" for m, v in months))
    print(f"report: {dst}")


if __name__ == "__main__":
    main(sys.argv)
