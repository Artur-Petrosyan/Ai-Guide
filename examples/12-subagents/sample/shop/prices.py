def format_price(value):
    return f"{round(value, 2)} RUB."


def parse_price(text):
    return float(text.replace(",", "."))
