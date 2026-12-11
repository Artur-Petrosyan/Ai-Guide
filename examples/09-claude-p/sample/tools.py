"""Tools of the notes server: a teaching file for checking documentation.

word_count follows the standard in DOCS_STANDARD.md; slugify has an incomplete description:
on this file check_docs.py shows what an issue looks like.
"""

import re


def word_count(text: str) -> int:
    """Counts the words in a text.

    When to use: to estimate the length of a note before summing it up, or to check
    a word limit. Not for counting characters: use len(text).

    Args:
        text: The note text. An empty string gives 0.

    Returns:
        The number of words: runs of letters, digits and the underscore.

    Example:
        >>> word_count("Release on Friday")
        3
    """
    return len(re.findall(r"\w+", text))


def slugify(text: str, max_len: int = 60) -> str:
    """Makes a note id from a title."""
    slug = re.sub(r"\W+", "-", text.lower()).strip("-")
    return slug[:max_len].rstrip("-")
