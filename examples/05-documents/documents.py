"""Images, PDF and citations: ask Claude about a file and get an answer that points to its source.

What it shows:
- an image (.png .jpg .jpeg .gif .webp) goes as image, a PDF or text (.txt .md) goes as document;
- the file comes before the question: Claude answers better that way;
- documents have citations on: the answer arrives as several text blocks, and some of them
  carry citations: the exact quoted text and its place in the document (pages for PDF, characters for text).
  Images cannot be cited;
- before sending, the request is counted for free with count_tokens (base64 only, as here).

Run:
  pip install -U anthropic
  ant auth login                 (or the environment variable ANTHROPIC_API_KEY)
  python documents.py                                   the sample.txt rules and a question about them
  python documents.py report.pdf "What is the document about? One sentence."
  python documents.py photo.png "What is in the picture?"

One paid request to claude-opus-5-5; counting tokens is free.
"""

import base64
import sys
from pathlib import Path

import anthropic

sys.stdout.reconfigure(encoding="utf-8")  # so that UTF-8 text prints in the console of Windows
sys.stderr.reconfigure(encoding="utf-8")

MODEL = "claude-opus-5-5"
MEDIA_TYPES = {
    ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".gif": "image/gif", ".webp": "image/webp",
    ".pdf": "application/pdf", ".txt": "text/plain", ".md": "text/plain",
}

path = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).with_name("sample.txt")
question = sys.argv[2] if len(sys.argv) > 2 else "How many books can I take, and for how long? Can I renew them?"


def file_block(path: Path) -> dict:
    """The block for a file: image for pictures, document with citations for PDF and text."""
    if not path.is_file():
        sys.exit(f"No such file: {path}")
    media_type = MEDIA_TYPES.get(path.suffix.lower())
    if media_type is None:
        sys.exit(f"Cannot send {path.suffix}: supported types are {', '.join(MEDIA_TYPES)}. "
                 "Convert .docx and .xlsx files to text or PDF.")
    data = path.read_bytes()
    if media_type.startswith("image/"):
        source = {"type": "base64", "media_type": media_type, "data": base64.standard_b64encode(data).decode()}
        return {"type": "image", "source": source}
    if media_type == "application/pdf":
        source = {"type": "base64", "media_type": media_type, "data": base64.standard_b64encode(data).decode()}
    else:
        source = {"type": "text", "media_type": "text/plain", "data": data.decode("utf-8")}
    return {
        "type": "document",
        "source": source,
        "title": path.name,  # the model sees the title but does not cite it
        "citations": {"enabled": True},  # turned on for each document in the request
    }


def where(c) -> str:
    """Where the citation is in the document. The end of the range is not included."""
    if c.type == "page_location":  # PDF: pages, counted from 1
        last = c.end_page_number - 1
        pages = f"p. {c.start_page_number}" + (f"–{last}" if last > c.start_page_number else "")
        return f"{c.document_title}, {pages}"
    if c.type == "char_location":  # text: characters from 0, as the slice text[start:end]
        return f"{c.document_title}, characters {c.start_char_index}–{c.end_char_index}"
    if c.type == "content_block_location":  # your own blocks: numbered from 0
        last = c.end_block_index - 1
        blocks = f"block {c.start_block_index}" + (f"–{last}" if last > c.start_block_index else "")
        return f"{c.document_title}, {blocks}"
    return c.type


messages = [{"role": "user", "content": [file_block(path), {"type": "text", "text": question}]}]

client = anthropic.Anthropic()  # the SDK finds the key or the `ant auth login` sign-in itself

tokens = client.messages.count_tokens(model=MODEL, messages=messages).input_tokens
print(f"File: {path.name}; the request takes about {tokens} input tokens")

try:
    response = client.beta.messages.create(
        model=MODEL,
        max_tokens=4000,
        messages=messages,
        # a fallback model on the server: if the model refuses, the API repeats the request on another one
        betas=["server-side-fallback-2026-07-01"],
        fallbacks="default",
    )
except anthropic.BadRequestError as e:  # for example, an image over 10 MB or a password-protected PDF
    sys.exit(f"API rejected the request: {e.message}")

# A reply with citations is several text blocks in a row. We join them and put a footnote number
# after each block that has citations.
notes = []
answer = []
for block in response.content:
    if block.type != "text":  # thinking blocks and the rest are skipped
        continue
    answer.append(block.text)
    for c in block.citations or []:
        notes.append(c)
        answer.append(f"[{len(notes)}]")

print("\n" + ("".join(answer) or "(no text)"))
for i, c in enumerate(notes, 1):
    print(f"  [{i}] “{c.cited_text.strip()}” — {where(c)}")
if not notes and not MEDIA_TYPES[path.suffix.lower()].startswith("image/"):
    print("  (no citations: for example, the PDF is a scan without a text layer)")

print(f"\nstop_reason={response.stop_reason}  model={response.model}  "
      f"tokens: input {response.usage.input_tokens}, output {response.usage.output_tokens}")
if response.stop_reason in ("max_tokens", "model_context_window_exceeded"):
    print("[reply cut short: raise max_tokens or split the document]")
elif response.stop_reason == "refusal":
    print("[the model refused to answer, and so did the fallback model]")
