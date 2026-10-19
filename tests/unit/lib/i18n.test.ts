import { afterEach, describe, expect, it } from "vitest";
import { en, hi, pageLang, toLocale, translator, type MessageKey } from "@/lib/i18n/messages";

const keys = Object.keys(en) as MessageKey[];
afterEach(() => {
  for (const k of keys) delete hi[k];
});

describe("Hindi-ready strings", () => {
  it("falls back to English for anything not yet translated", () => {
    hi["nav.learn"] = "सीखें";
    const t = translator("hi");
    expect(t("nav.learn")).toBe("सीखें");
    expect(t("nav.practice")).toBe("Practice");
    expect(translator("en")("nav.learn")).toBe("Learn");
  });

  it("marks the page Hindi only once every string is translated", () => {
    expect(pageLang("hi")).toBe("en");
    for (const k of keys) hi[k] = `हि ${k}`;
    expect(pageLang("hi")).toBe("hi");
    expect(pageLang("en")).toBe("en");
  });

  it("treats anything but 'hi' as English", () => {
    expect(toLocale("hi")).toBe("hi");
    expect(toLocale("fr")).toBe("en");
    expect(toLocale(undefined)).toBe("en");
  });
});
