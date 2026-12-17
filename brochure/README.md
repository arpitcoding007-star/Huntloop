# Capability catalogue and product screens

- `catalogue.mjs` is the capability catalogue: every capability with its status
  and what it still needs. `node scripts/features-doc.mjs` writes the public
  [feature reference](../docs/product/features.md) from it, and `npm run
  audit:site` (DOC-FEATURES) fails when the two disagree.
- `shots/s-*.png` are product screens captured in a fictional workspace on an
  isolated test backend. `fonts/` holds the Geist files the PDFs embed.
- The Product Overview's text and builder are internal and are kept outside
  this public repository.
