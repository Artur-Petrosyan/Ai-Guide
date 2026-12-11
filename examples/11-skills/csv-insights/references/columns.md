# Column names

The script expects these columns: `date` (YYYY-MM-DD), `product`, `region`, `qty`, `price`.
Revenue is `qty * price` for each row.

Common alternatives:

| In the file | Rename to |
|---|---|
| `order_date`, `day` | `date` |
| `item`, `sku_name` | `product` |
| `area`, `city` | `region` |
| `quantity`, `count` | `qty` |
| `unit_price` | `price` |

Write a renamed copy of the file (keep the original), then run the script on the copy.

If the file has a `total` or `amount` column instead of `qty` and `price`, revenue is not `qty * price`.
Say so in the answer and ask which column holds revenue: do not guess.
