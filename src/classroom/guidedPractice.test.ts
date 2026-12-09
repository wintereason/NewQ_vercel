import { describe, expect, it } from "vitest";
import { courseFor } from "../learning/content";
import { advancePractice, guideFrom, respondToRepeat } from "./guidedPractice";
import { checkRepeat, classroomTranscript } from "./repeat";
import { buildLessonScript } from "./script";

const lesson = courseFor("zh", "beginner").lessons[0];
const steps = buildLessonScript(lesson, { name: "Ribbon Girl" }, "zh", "literal");

describe("teacher-led speaking practice", () => {
  it("prompts for every target word and example in authored order, then plays the recap", () => {
    const expected = steps.flatMap(step => step.say.filter(line => line.voice === "target").map(line => line.id));
    const prompted: string[] = [];
    let turn = guideFrom(steps, { step: 0, line: 0 });
    expect(turn.lines[0].utterance.id).toBe("intro:hello");
    for (const id of expected) {
      const exercise = turn.exercise!;
      expect(exercise.model.id).toBe(id);
      expect(turn.lines.at(-1)?.utterance.id).toBe("practice:your-turn");
      expect(turn.lines.at(-1)?.utterance.exampleOf).toBe(exercise.model.exampleOf);
      prompted.push(exercise.model.id);
      turn = respondToRepeat(steps, exercise, checkRepeat(exercise.model.text, exercise.model.text, "spoken", "zh"));
      expect(turn.lines[0].utterance.text).toBe("Yes, I heard the right words.");
    }
    expect(prompted).toEqual(expected);
    expect(turn.finished).toBe(true);
    expect(turn.exercise).toBeUndefined();
    expect(turn.lines.at(-1)?.utterance.id).toBe("recap:done");
  });

  it("accepts the traditional spelling the recognizer returned without treating a different tone word as a match", () => {
    const first = guideFrom(steps, { step: 0, line: 0 }).exercise!;
    expect(first.model.text).toBe("妈");
    expect(classroomTranscript("媽。", { phrase: first.model.text }, "zh")).toMatchObject({ kind: "repeat", result: { text: "媽。", matched: true } });
    const retry = respondToRepeat(steps, first, checkRepeat("馬", first.model.text, "spoken", "zh"));
    expect(retry.exercise).toEqual({ ...first, retried: true });
    expect(retry.lines.map(({ utterance }) => utterance.id)).toEqual(["practice:retry", first.model.id, "practice:your-turn"]);
    expect(retry.lines[1].utterance).toEqual(first.model);
  });

  it("advances after the second mismatch without marking the phrase correct", () => {
    const first = guideFrom(steps, { step: 0, line: 0 }).exercise!;
    const wrong = checkRepeat("馬", first.model.text, "spoken", "zh");
    const retry = respondToRepeat(steps, first, wrong);
    const next = respondToRepeat(steps, retry.exercise!, wrong);
    expect(next.lines[0].utterance.id).toBe("practice:unconfirmed");
    expect(next.exercise?.model.text).toBe("妈妈");
    expect(next.exercise?.retried).toBeUndefined();
    expect(advancePractice(steps, first, "skip").exercise).toEqual(next.exercise);
  });

  it("keeps the written guide and omits spoken tone coaching and duplicate model phrases", () => {
    const horse = steps.find(step => step.slide.main === "马")!;
    expect(horse.slide.guide).toContain("tone 3");
    expect(horse.say.map(({ text }) => text)).toEqual(["马"]);
    expect(steps[0].say.map(({ text }) => text).join(" ")).not.toMatch(/tones|pitch/i);
  });

  it("retries an empty transcript and allows a one-off repeat to finish without advancing the lesson", () => {
    const model = guideFrom(steps, { step: 0, line: 0 }).exercise!.model;
    const exercise = { model };
    expect(respondToRepeat(steps, exercise, checkRepeat("…", model.text, "spoken", "zh")).exercise).toEqual({ ...exercise, retried: true });
    const match = respondToRepeat(steps, exercise, checkRepeat("媽", model.text, "spoken", "zh"));
    expect(match.exercise).toBeUndefined();
    expect(match.finished).toBeUndefined();
    expect(match.lines).toHaveLength(1);
  });
});
