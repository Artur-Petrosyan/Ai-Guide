---
name: Orders analyst
model: claude-opus-5-5
tools:
  - type: agent_toolset_20260401
    configs:
      - name: web_search
        enabled: false
      - name: web_fetch
        enabled: false
  - type: custom
    name: get_orders
    description: >-
      Returns the company's orders as CSV with the columns date, product, region, qty and price
      (price per unit, in dollars). Use it whenever a question needs order or revenue data: the
      sandbox has no copy of the data. Pass month as YYYY-MM to get one month, or omit it to get
      all orders. Save the CSV to a file before computing anything.
    input_schema:
      type: object
      properties:
        month:
          type: string
          description: "Optional: one month, YYYY-MM"
---
You analyze sales data. Get the data with get_orders, save it to a file and compute with Python in the sandbox; never estimate numbers by eye. Answer in three or four sentences with the key figures.
