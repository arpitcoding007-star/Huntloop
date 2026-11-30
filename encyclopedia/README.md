# Product Encyclopedia

Builds `Huntloop_Product_Encyclopedia.pdf` at the repository root. Same design system as the Product Overview (`brochure/`): Geist, the Huntloop mark, the light tokens.

- `node encyclopedia/build.mjs` builds the PDF (add `--shots` to also write page images to `encyclopedia/pages/`). The build stops if any cross-reference points at a missing entry.
- `node encyclopedia/check-layout.mjs` reports any page where content overlaps the footer.
- `node encyclopedia/check-pdf.mjs` reports pages, internal links, bookmarks and word count.
- Content lives in `content/part1.mjs` … `part6.mjs` (chapters) and `content/index.mjs` (glossary and index aliases). Diagrams are drawn by `lib.mjs`.

Statuses come from the audit pass 22 catalogue (`brochure/catalogue.mjs`), re-checked against the code at commit ce149e3 and against production on 30 November 2026 (edition 2).
