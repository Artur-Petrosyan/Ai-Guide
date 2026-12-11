---
name: csv-insights
description: Summarizes a CSV of orders or sales (revenue by product, region and month) and writes a Markdown report. Use when the user attaches a CSV with orders or sales and asks for totals, leaders, trends or a report.
---

# CSV insights

## Workflow

Copy this checklist and tick it off as you go:

- [ ] 1. Find the attached CSV: `find . -name "*.csv" -not -path "*/csv-insights/*"`
- [ ] 2. Check its header. The script needs `date,product,region,qty,price`.
      Other column names? Read [references/columns.md](references/columns.md) first.
- [ ] 3. Run the script from this skill's folder, and list the output in the same command:
      `python scripts/summarize.py <file.csv> "${OUTPUT_DIR:-.}/report.md" && ls "${OUTPUT_DIR:-.}"`
- [ ] 4. Exit code 2 means bad input: fix what the message says, then run step 3 again.
- [ ] 5. Answer in 3-4 sentences: the leading product and region, the trend by month. Mention report.md.

The script is the source of truth for the numbers: do not recompute them by hand.
