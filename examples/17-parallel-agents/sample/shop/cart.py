from shop.tax import TAX_RATE


def cart_total(items):
    """The cart total with tax. items: [{"price": float, "qty": int}]."""
    subtotal = 0.0
    for item in items:
        subtotal += item["price"] * item["qty"]
    return subtotal * (1 + TAX_RATE)


def apply_discount(total, percent):
    return total - total * percent / 100
