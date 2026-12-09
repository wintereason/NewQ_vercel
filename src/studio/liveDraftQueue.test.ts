import { afterEach, describe, expect, it, vi } from "vitest";
import { LiveDraftQueue } from "./liveDraftQueue";

afterEach(() => vi.useRealTimers());

describe("live Studio drafts", () => {
  it("batches ongoing draft requests but flushes pending text when recording stops", async () => {
    vi.useFakeTimers();
    const update = vi.fn(async () => {});
    const queue = new LiveDraftQueue(update);
    queue.markDirty();
    await vi.advanceTimersByTimeAsync(1);
    for (let i = 0; i < 3; i++) {
      queue.markDirty();
      await vi.advanceTimersByTimeAsync(4500);
    }
    expect(update).toHaveBeenCalledTimes(1);
    await queue.flush();
    expect(update).toHaveBeenCalledTimes(2);
  });
  it("publishes during continuing speech and coalesces new words without concurrent requests", async () => {
    vi.useFakeTimers();
    let text = "first phrase";
    let finish = () => {};
    const update = vi.fn(() => {
      const snapshot = text;
      return new Promise<void>((resolve) => {
        finish = () => { published.push(snapshot); resolve(); };
      });
    });
    const published: string[] = [];
    const queue = new LiveDraftQueue(update, 100);
    queue.markDirty();
    await vi.advanceTimersByTimeAsync(1);
    expect(update).toHaveBeenCalledTimes(1);
    text += " second phrase";
    queue.markDirty();
    text += " third phrase";
    queue.markDirty();
    await vi.advanceTimersByTimeAsync(200);
    expect(update).toHaveBeenCalledTimes(1);
    finish();
    await vi.advanceTimersByTimeAsync(1);
    expect(update).toHaveBeenCalledTimes(2);
    finish();
    expect(published).toEqual(["first phrase", "first phrase second phrase third phrase"]);
    await queue.flush();
    expect(update).toHaveBeenCalledTimes(2);
  });

  it("does not postpone an already scheduled update when another phrase arrives", async () => {
    vi.useFakeTimers();
    const update = vi.fn(async () => {});
    const queue = new LiveDraftQueue(update, 100);
    queue.markDirty();
    await vi.advanceTimersByTimeAsync(1);
    queue.markDirty();
    await vi.advanceTimersByTimeAsync(80);
    queue.markDirty();
    await vi.advanceTimersByTimeAsync(19);
    expect(update).toHaveBeenCalledTimes(2);
  });

  it("flushes pending speech immediately and discards cancelled updates", async () => {
    vi.useFakeTimers();
    const update = vi.fn(async () => {});
    const queue = new LiveDraftQueue(update, 100);
    queue.markDirty();
    await queue.flush();
    expect(update).toHaveBeenCalledTimes(1);
    queue.markDirty();
    queue.cancel();
    await vi.advanceTimersByTimeAsync(200);
    await queue.flush();
    expect(update).toHaveBeenCalledTimes(1);
  });
});
