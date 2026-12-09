import { describe, expect, it } from "vitest";
import { unzipSync, strFromU8 } from "fflate";
import { toDocx, toHtml, toPdf } from "../src/studio/browserExport";

describe("browser export", () => {
  it("escapes html", () => {
    expect(toHtml("<b>hi</b>\n\nnext")).toContain("&lt;b&gt;hi&lt;/b&gt;");
  });
  it("makes a docx zip containing the text", () => {
    const files = unzipSync(toDocx("Hello & world\nLine 2"));
    expect(Object.keys(files)).toContain("word/document.xml");
    expect(strFromU8(files["word/document.xml"])).toContain("Hello &amp; world");
  });
  it("makes a valid-looking multi-page pdf", () => {
    const pdf = new TextDecoder("latin1").decode(toPdf(Array.from({ length: 120 }, (_, i) => `line ${i} (x)`).join("\n")));
    expect(pdf.startsWith("%PDF-1.4")).toBe(true);
    expect(pdf).toContain("/Count 3");
    expect(pdf).toContain("line 119 \(x\)");
    expect(pdf.trimEnd().endsWith("%%EOF")).toBe(true);
  });
});

import { toPptx } from "../src/studio/browserExport";
describe("pptx export", () => {
  it("makes one slide per block with consistent package parts", () => {
    const files = unzipSync(toPptx("Title A\nbullet 1\n\nTitle B & C\nbullet 2"));
    const names = Object.keys(files);
    expect(names).toContain("ppt/slides/slide1.xml");
    expect(names).toContain("ppt/slides/slide2.xml");
    expect(names).not.toContain("ppt/slides/slide3.xml");
    expect(strFromU8(files["ppt/slides/slide2.xml"])).toContain("Title B &amp; C");
    const ct = strFromU8(files["[Content_Types].xml"]);
    for (const n of names.filter((n) => n.startsWith("ppt/slides/slide"))) if (n.endsWith(".xml") && !n.includes("_rels")) expect(ct).toContain("/" + n);
    expect(strFromU8(files["ppt/presentation.xml"])).toContain("sldIdLst");
  });
});

describe("html images", () => {
  it("embeds images as data URIs", () => {
    expect(toHtml("x", "t", [{ png: "AAAA", caption: "A cat" }])).toContain("data:image/png;base64,AAAA");
  });
});
