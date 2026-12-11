from shop.cart import cart_total


def test_total():
    assert cart_total([{"price": 10.0, "qty": 2}]) == 24.0
