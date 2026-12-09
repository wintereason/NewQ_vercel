import { describe, expect, it } from "vitest";
import { topicsFromDocument } from "../src/web/studyTopics";

const md = `# Photosynthesis
First, plants absorb sunlight. Then they convert water and carbon dioxide into glucose. Finally, oxygen is released.

# Mitosis vs Meiosis
Mitosis makes identical cells vs meiosis makes four unique cells.

# Deforestation
Trees are cut down, which means carbon dioxide levels rise.
`;

describe("topicsFromDocument", () => {
  const topics = topicsFromDocument(md);
  it("makes one topic per heading with a diagram", () => {
    expect(topics.map((t) => t.title)).toEqual(["Photosynthesis", "Mitosis vs Meiosis", "Deforestation"]);
    expect(topics.every((t) => t.shapes.length > 0)).toBe(true);
  });
  it("picks process, comparison and cause-effect layouts", () => {
    expect(topics[0].shapes.filter((s) => s.kind === "arrow").length).toBeGreaterThanOrEqual(1);
    expect(topics[1].shapes.filter((s) => s.kind === "box")).toHaveLength(2);
    expect(topics[2].shapes.map((s) => s.kind)).toEqual(["box", "arrow", "highlight"]);
  });
  it("returns nothing for empty input and respects max", () => {
    expect(topicsFromDocument("")).toEqual([]);
    expect(topicsFromDocument(md, 2)).toHaveLength(2);
  });
});
