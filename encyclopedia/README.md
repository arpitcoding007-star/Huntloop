# Product Encyclopedia

Builds `Huntloop_Product_Encyclopedia.pdf` (light) and `Huntloop_Product_Encyclopedia_Dark.pdf` at the repository root. Same design system as the Product Overview (`brochure/`): Geist, the Huntloop mark, its light and dark tokens. Product screens come from `brochure/shots/` in the matching theme.

- `node encyclopedia/build.mjs` builds both PDFs (`--light` or `--dark` for one; add `--shots` to also write page images to `encyclopedia/pages/` and `pages-dark/`). The build stops if any cross-reference points at a missing entry.
- `node encyclopedia/check-layout.mjs` reports any page where content overlaps the footer.
- `node encyclopedia/check-pdf.mjs` reports pages, internal links, bookmarks and word count.
- Content lives in `content/part1.mjs` … `part6.mjs` (chapters) and `content/index.mjs` (glossary and index aliases). Diagrams are drawn by `lib.mjs`.

Statuses come from the audit pass 22 catalogue (`brochure/catalogue.mjs`), re-checked against the code at commit 9696c47 and against production on 1 December 2026 (edition 4), and brought to release 0.14.0 on 8 December 2026 (edition 5).
