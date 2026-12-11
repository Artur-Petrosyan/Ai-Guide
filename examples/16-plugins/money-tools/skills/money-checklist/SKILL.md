---
name: money-checklist
description: The team's checklist for code that handles money (prices, totals, taxes, discounts). Use when writing or reviewing such code, or when asked how money must be handled here.
---

# Money checklist

1. Amounts are Decimal or integer cents, never float.
2. Rounding is explicit, in one place, with a stated rule.
3. Percentages and discounts are checked for a valid range.
4. Every money function has a test.

When you review, report each problem as `path:line — problem — fix`, most severe first.
For a full review of several files, hand the work to the `money-reviewer` agent of this plugin.
