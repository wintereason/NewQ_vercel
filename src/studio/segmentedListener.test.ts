import { afterEach, expect, it, vi } from "vitest";
import { SegmentedListener, type Segment } from "./segmentedListener";

afterEach(() => vi.unstubAllGlobals());

function microphone() {
  const processor = {
    onaudioprocess: (_event: AudioProcessingEvent) => {},
    connect: vi.fn(),
    disconnect: vi.fn(),
  };
  const source = { connect: vi.fn(), disconnect: vi.fn() };
  const track = { stop: vi.fn(), addEventListener: vi.fn() };
  const stream = { getTracks: () => [track], getAudioTracks: () => [track] };
  const getUserMedia = vi.fn(async () => stream);
  vi.stubGlobal("navigator", { mediaDevices: { getUserMedia } });
  vi.stubGlobal("AudioContext", class {
    sampleRate = 16000;
    destination = {};
    createMediaStreamSource() { return source; }
    createScriptProcessor() { return processor; }
    close() { return Promise.resolve(); }
  });
  return {
    track, stream, getUserMedia,
    feed(seconds: number, volume: number) {
      const audio = new Float32Array(1600).fill(volume);
      for (let i = 0; i < seconds * 10; i++) {
        processor.onaudioprocess({ inputBuffer: { getChannelData: () => audio } } as unknown as AudioProcessingEvent);
      }
    },
  };
}

it("emits continuous speech before Stop and flushes the tail", async () => {
  const mic = microphone();
  const segments: Segment[] = [];
  const listener = new SegmentedListener({ onSegment: (segment) => segments.push(segment) });
  await listener.start();
  mic.feed(5, 0.1);
  expect(segments.map((s) => s.audio.length)).toEqual([72000]);
  await listener.stop();
  expect(segments.map((s) => s.audio.length)).toEqual([72000, 8000]);
  expect(mic.track.stop).toHaveBeenCalledOnce();
});

it("emits a short phrase after a pause without buffering the earlier silence", async () => {
  const mic = microphone();
  const onSegment = vi.fn();
  const listener = new SegmentedListener({ onSegment });
  await listener.start();
  mic.feed(10, 0);
  mic.feed(1, 0.1);
  mic.feed(0.7, 0);
  expect(onSegment).toHaveBeenCalledOnce();
  expect(onSegment.mock.calls[0][0].durationMs).toBe(2000);
  await listener.stop();
});

it("closes a microphone granted after cancellation", async () => {
  const mic = microphone();
  let grant = () => {};
  mic.getUserMedia.mockImplementation(() => new Promise((resolve) => {
    grant = () => resolve(mic.stream);
  }));
  const listener = new SegmentedListener({ onSegment: vi.fn() });
  const starting = listener.start();
  listener.cancel();
  grant();
  await starting;
  expect(mic.track.stop).toHaveBeenCalledOnce();
});

it("captures one push-to-talk command across pauses and closes the microphone on release", async () => {
  const mic = microphone();
  const onSegment = vi.fn();
  const listener = new SegmentedListener({ onSegment, commitOnRelease: true });
  await listener.start();
  mic.feed(0.6, 0.1);
  mic.feed(1.2, 0);
  mic.feed(0.6, 0.1);
  mic.feed(1, 0);
  expect(onSegment).not.toHaveBeenCalled();
  await listener.stop();
  expect(onSegment).toHaveBeenCalledOnce();
  expect(onSegment.mock.calls[0][0].durationMs).toBe(2600);
  expect(mic.track.stop).toHaveBeenCalledOnce();
});

it("drops an overlong hold without submitting its ending as a separate command", async () => {
  const mic = microphone();
  const onSegment = vi.fn();
  const listener = new SegmentedListener({ onSegment, commitOnRelease: true });
  await listener.start();
  mic.feed(24, 0.1);
  mic.feed(1, 0);
  mic.feed(1, 0.1);
  await listener.stop();
  expect(onSegment).not.toHaveBeenCalled();
  expect(mic.track.stop).toHaveBeenCalledOnce();
});

it("waits for a full pause and discards both an overlong phrase and its suffix in Live Assist", async () => {
  const mic = microphone();
  const onSegment = vi.fn();
  const onIncomplete = vi.fn();
  const listener = new SegmentedListener({ onSegment, onIncomplete });
  await listener.start();
  mic.feed(3, 0.1);
  mic.feed(0.2, 0);
  expect(onSegment).not.toHaveBeenCalled();
  mic.feed(22, 0.1);
  mic.feed(0.7, 0);
  expect(onIncomplete).toHaveBeenCalledOnce();
  expect(onSegment).not.toHaveBeenCalled();
  mic.feed(1, 0.1);
  mic.feed(0.7, 0);
  expect(onSegment).toHaveBeenCalledOnce();
  mic.feed(1, 0.1);
  await listener.stop();
  expect(onSegment).toHaveBeenCalledOnce();
});

it("discards partial speech and playback echo without submitting either as a phrase", async () => {
  const mic = microphone();
  const onSegment = vi.fn();
  const listener = new SegmentedListener({ onSegment, onIncomplete: vi.fn() });
  await listener.start();
  mic.feed(0.7, 0.1);
  listener.setCaptureBlocked(true);
  mic.feed(2, 0.1);
  mic.feed(0.7, 0);
  listener.setCaptureBlocked(false);
  mic.feed(0.7, 0);
  expect(onSegment).not.toHaveBeenCalled();
  mic.feed(0.3, 0.1);
  mic.feed(0.7, 0);
  expect(onSegment).toHaveBeenCalledOnce();
  listener.cancel();
});

it("lets task capture emit an instruction at a shorter pause while remaining open for the next instruction", async () => {
  const mic = microphone();
  const onSegment = vi.fn();
  const listener = new SegmentedListener({ onSegment, onIncomplete: vi.fn(), phrasePauseMs: 400 });
  await listener.start();
  mic.feed(0.7, 0.1);
  mic.feed(0.3, 0);
  expect(onSegment).not.toHaveBeenCalled();
  mic.feed(0.1, 0);
  expect(onSegment).toHaveBeenCalledOnce();
  expect(mic.track.stop).not.toHaveBeenCalled();
  mic.feed(0.8, 0.1);
  mic.feed(0.4, 0);
  expect(onSegment).toHaveBeenCalledTimes(2);
  listener.cancel();
});

it("routes short audio heard during playback only to the audio dismissal callback", async () => {
  const mic = microphone();
  const onHearing = vi.fn();
  const onSegment = vi.fn();
  const onPlaybackSegment = vi.fn();
  const listener = new SegmentedListener({ onHearing, onSegment, onPlaybackSegment, onIncomplete: vi.fn() });
  await listener.start();
  listener.setCaptureBlocked(true);
  mic.feed(0.4, 0.14);
  mic.feed(0.3, 0);
  expect(onPlaybackSegment).toHaveBeenCalledOnce();
  expect(onHearing).not.toHaveBeenCalled();
  expect(onSegment).not.toHaveBeenCalled();
  listener.setCaptureBlocked(false);
  mic.feed(0.4, 0.14);
  mic.feed(0.7, 0);
  expect(onSegment).toHaveBeenCalledOnce();
  listener.cancel();
});
