import { describe, expect, it } from "vitest";
import { CHIBIS, CharacterPrefsSchema } from "./config";
import { avatarReplyVoice } from "../voice/onlineVoice";
import sharp from "sharp";
import { chibiPose } from "./chibiPose";

describe("small desktop characters", () => {
  it("opens older preferences with the small default and preserves a chosen character", () => {
    expect(CharacterPrefsSchema.parse({ art: "bob", view: "expanded" })).toMatchObject({ art: "bob", view: "expanded", chibi: "hoodie-boy" });
    expect(CharacterPrefsSchema.parse({ chibi: "silver-haired-girl" }).chibi).toBe("silver-haired-girl");
    expect(CharacterPrefsSchema.parse({ chibi: "classic" }).chibi).toBe("hoodie-boy");
    expect(CharacterPrefsSchema.parse({ chibi: "unknown appearance" }).chibi).toBe("hoodie-boy");
  });

  it("ships four transparent 3 by 3 pose sheets", async () => {
    expect(CHIBIS).toHaveLength(4);
    for (const chibi of CHIBIS) {
      const file = new URL(`../../assets/chibis/${chibi}.webp`, import.meta.url);
      const buffer = await import("node:fs/promises").then(({ readFile }) => readFile(file));
      expect(await sharp(buffer).metadata()).toMatchObject({ width: 360, height: 450, hasAlpha: true });
    }
  });

  it("keeps the reply voice keyed to the selected character and saves Windows choices independently", () => {
    const restored = CharacterPrefsSchema.parse({
      chibi: "silver-haired-girl", art: "bob",
      chibiVoices: { "silver-haired-girl": { voiceURI: "installed-voice", rate: .9 } },
    });
    for (const chibi of CHIBIS) {
      expect(avatarReplyVoice({ ...restored, chibi }, "en")).toMatchObject({
        matchLocalLanguage: true, onlineVoiceId: `avatar:${chibi}`, pitch: 1,
        voiceURI: chibi === restored.chibi ? "installed-voice" : null,
      });
    }
  });

  it("uses distinct poses for task activity and keeps success tied to a verified result", () => {
    const expressions = ["listening", "thinking", "serious", "worried", "surprised"] as const;
    expect(expressions.map(expression => chibiPose(expression))).toEqual(["listen", "think", "gesture", "concern", "surprise"]);
    expect(chibiPose("happy")).toBe("rest");
    expect(chibiPose("happy", true)).toBe("smile");
    expect(chibiPose("error", true)).toBe("concern");
  });
});
