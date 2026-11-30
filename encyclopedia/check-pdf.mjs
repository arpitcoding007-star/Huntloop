import { getDocumentProxy, extractText } from "unpdf"; import fs from "node:fs";
const pdf = await getDocumentProxy(new Uint8Array(fs.readFileSync("Huntloop_Product_Encyclopedia.pdf")));
let links = 0, internal = 0;
for (let i = 1; i <= pdf.numPages; i++) { const a = await (await pdf.getPage(i)).getAnnotations(); for (const x of a) if (x.subtype === "Link") { links++; if (x.dest) internal++; } }
const outline = await pdf.getOutline();
const { text } = await extractText(pdf, { mergePages: false });
const p2 = text[1].slice(0, 300);
console.log({ pages: pdf.numPages, links, internal, outlineTop: outline?.length, outlineFirst: outline?.slice(0, 4).map(o => o.title), words: text.join(" ").split(/\s+/).length });
console.log("p96 sample:", text[95].slice(0, 200));
