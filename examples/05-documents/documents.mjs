// Images, PDF and citations: ask Claude about a file and get an answer that points to its source.
//
// What it shows:
// - an image (.png .jpg .jpeg .gif .webp) goes as image, a PDF or text (.txt .md) goes as document;
// - the file comes before the question: Claude answers better that way;
// - documents have citations on: the answer arrives as several text blocks, and some of them
//   carry citations: the exact quoted text and its place in the document (pages for PDF, characters for text).
//   Images cannot be cited;
// - before sending, the request is counted for free with countTokens (base64 only, as here).
//
// Run:
//   npm install @anthropic-ai/sdk
//   ant auth login                 (or the environment variable ANTHROPIC_API_KEY)
//   node documents.mjs                                   the sample.txt rules and a question about them
//   node documents.mjs report.pdf "What is the document about? One sentence."
//   node documents.mjs photo.png "What is in the picture?"
//
// One paid request to claude-opus-5-5; counting tokens is free.

import Anthropic from "@anthropic-ai/sdk";
import { existsSync, readFileSync } from "node:fs";
import { basename, extname } from "node:path";
import { fileURLToPath } from "node:url";

const MODEL = "claude-opus-5-5";
const MEDIA_TYPES = {
  ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".gif": "image/gif", ".webp": "image/webp",
  ".pdf": "application/pdf", ".txt": "text/plain", ".md": "text/plain",
};

const path = process.argv[2] ?? fileURLToPath(new URL("sample.txt", import.meta.url));
const question = process.argv[3] ?? "How many books can I take, and for how long? Can I renew them?";

// The block for a file: image for pictures, document with citations for PDF and text.
function fileBlock(path) {
  if (!existsSync(path)) {
    console.error(`No such file: ${path}`);
    process.exit(1);
  }
  const mediaType = MEDIA_TYPES[extname(path).toLowerCase()];
  if (!mediaType) {
    console.error(`Cannot send ${extname(path)}: supported types are ${Object.keys(MEDIA_TYPES).join(", ")}. ` +
      "Convert .docx and .xlsx files to text or PDF.");
    process.exit(1);
  }
  const data = readFileSync(path);
  if (mediaType.startsWith("image/")) {
    return { type: "image", source: { type: "base64", media_type: mediaType, data: data.toString("base64") } };
  }
  const source = mediaType === "application/pdf"
    ? { type: "base64", media_type: mediaType, data: data.toString("base64") }
    : { type: "text", media_type: "text/plain", data: data.toString("utf8") };
  return {
    type: "document",
    source,
    title: basename(path), // the model sees the title but does not cite it
    citations: { enabled: true }, // turned on for each document in the request
  };
}

// Where the citation is in the document. The end of the range is not included.
function where(c) {
  if (c.type === "page_location") { // PDF: pages, counted from 1
    const last = c.end_page_number - 1;
    return `${c.document_title}, p. ${c.start_page_number}${last > c.start_page_number ? "–" + last : ""}`;
  }
  if (c.type === "char_location") { // text: characters from 0, as text.slice(start, end)
    return `${c.document_title}, characters ${c.start_char_index}–${c.end_char_index}`;
  }
  if (c.type === "content_block_location") { // your own blocks: numbered from 0
    const last = c.end_block_index - 1;
    return `${c.document_title}, block ${c.start_block_index}${last > c.start_block_index ? "–" + last : ""}`;
  }
  return c.type;
}

const messages = [{ role: "user", content: [fileBlock(path), { type: "text", text: question }] }];

const client = new Anthropic(); // the SDK finds the key or the `ant auth login` sign-in itself

const { input_tokens } = await client.messages.countTokens({ model: MODEL, messages });
console.log(`File: ${basename(path)}; the request takes about ${input_tokens} input tokens`);

let response;
try {
  response = await client.beta.messages.create({
    model: MODEL,
    max_tokens: 4000,
    messages,
    // a fallback model on the server: if the model refuses, the API repeats the request on another one
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
  });
} catch (e) {
  if (!(e instanceof Anthropic.BadRequestError)) throw e;
  console.error(`API rejected the request: ${e.message}`); // for example, an image over 10 MB or a password-protected PDF
  process.exit(1);
}

// A reply with citations is several text blocks in a row. We join them and put a footnote number
// after each block that has citations.
const notes = [];
let answer = "";
for (const block of response.content) {
  if (block.type !== "text") continue; // thinking blocks and the rest are skipped
  answer += block.text;
  for (const c of block.citations ?? []) {
    notes.push(c);
    answer += `[${notes.length}]`;
  }
}

console.log("\n" + (answer || "(no text)"));
notes.forEach((c, i) => console.log(`  [${i + 1}] “${c.cited_text.trim()}” — ${where(c)}`));
if (notes.length === 0 && !MEDIA_TYPES[extname(path).toLowerCase()].startsWith("image/")) {
  console.log("  (no citations: for example, the PDF is a scan without a text layer)");
}

console.log(`\nstop_reason=${response.stop_reason}  model=${response.model}  ` +
  `tokens: input ${response.usage.input_tokens}, output ${response.usage.output_tokens}`);
if (response.stop_reason === "max_tokens" || response.stop_reason === "model_context_window_exceeded") {
  console.log("[reply cut short: raise max_tokens or split the document]");
} else if (response.stop_reason === "refusal") {
  console.log("[the model refused to answer, and so did the fallback model]");
}
