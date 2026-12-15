import { describe, it, expect } from "vitest";
import {
  cronToScheduleFields,
  isValidTimeOfDay,
  parseCronSchedule,
  scheduleToCron,
  type ScheduleFormValues,
} from "#/utils/automation-schedule";

describe("automation-schedule", () => {
  describe("parseCronSchedule", () => {
    it("decodes Daily / Weekdays / Weekly preset cron expressions", () => {
      // Arrange — three representative preset strings the edit modal
      // needs to round-trip into UI state.
      const cases = {
        daily: "0 9 * * *",
        weekdays: "30 8 * * 1-5",
        weekly: "0 14 * * 3",
      };

      // Act
      const daily = parseCronSchedule(cases.daily);
      const weekdays = parseCronSchedule(cases.weekdays);
      const weekly = parseCronSchedule(cases.weekly);

      // Assert
      expect(daily).toEqual({ kind: "daily", hour: 9, minute: 0 });
      expect(weekdays).toEqual({ kind: "weekdays", hour: 8, minute: 30 });
      expect(weekly).toEqual({
        kind: "weekly",
        hour: 14,
        minute: 0,
        weekday: 3,
      });
    });

    it("falls back to 'custom' for cron strings that don't match a preset", () => {
      // Arrange — schedules the UI must NOT silently rewrite when saving:
      // multi-value hour, monthly DOM, missing fields, garbage.
      const inputs = ["0 9,17 * * *", "0 9 1 * *", "every 5 minutes", ""];

      // Act
      const results = inputs.map(parseCronSchedule);

      // Assert — every non-preset stays as kind: "custom".
      expect(results.every((r) => r.kind === "custom")).toBe(true);
    });
  });

  describe("scheduleToCron and cronToScheduleFields", () => {
    const base: ScheduleFormValues = {
      frequency: "daily",
      time: "09:00",
      weekday: "1",
      scheduleDateTime: "",
      customSchedule: "",
    };

    it.each([
      ["hourly", { frequency: "hourly" }, "0 * * * *"],
      ["daily", { frequency: "daily", time: "07:30" }, "30 7 * * *"],
      ["weekdays", { frequency: "weekdays", time: "08:00" }, "0 8 * * 1-5"],
      [
        "weekly",
        { frequency: "weekly", time: "17:00", weekday: "5" },
        "0 17 * * 5",
      ],
    ] as const)(
      "round-trips a %s schedule through its cron",
      (_kind, patch, cron) => {
        // Act
        const written = scheduleToCron({ ...base, ...patch });
        const read = cronToScheduleFields(written);

        // Assert
        expect(written).toBe(cron);
        expect(read).toEqual(patch);
      },
    );

    it("keeps a cron the tabs cannot name as a custom expression", () => {
      // Act
      const read = cronToScheduleFields("*/15 * * * *");

      // Assert
      expect(read).toEqual({
        frequency: "custom",
        customSchedule: "*/15 * * * *",
      });
      expect(scheduleToCron({ ...base, ...read })).toBe("*/15 * * * *");
    });
  });

  describe("a cleared time of day (#17948)", () => {
    const base: ScheduleFormValues = {
      frequency: "daily",
      time: "09:00",
      weekday: "1",
      scheduleDateTime: "",
      customSchedule: "",
    };

    it("keeps the default hour instead of reading an empty field as 00:00", () => {
      // Arrange — clearing `<input type="time">` yields "", and
      // `Number("") === 0` used to write midnight over the user's 09:00.
      const cleared = { ...base, time: "" };

      // Act + Assert
      expect(scheduleToCron(cleared)).toBe("0 9 * * *");
      expect(scheduleToCron({ ...cleared, frequency: "weekdays" })).toBe(
        "0 9 * * 1-5",
      );
      expect(
        scheduleToCron({ ...cleared, frequency: "weekly", weekday: "3" }),
      ).toBe("0 9 * * 3");
    });

    it("never writes NaN for a malformed time", () => {
      // Arrange — partial edits and out-of-range values must not reach cron.
      const inputs = ["9", "09:", "25:00", "09:75"];

      // Act + Assert
      for (const time of inputs) {
        expect(scheduleToCron({ ...base, time })).toBe("0 9 * * *");
      }
      // A hand-typed single-digit value is still a real time.
      expect(scheduleToCron({ ...base, time: "9:5" })).toBe("5 9 * * *");
    });

    it("accepts only a complete HH:MM value as a time of day", () => {
      // Act + Assert
      expect(isValidTimeOfDay("09:00")).toBe(true);
      expect(isValidTimeOfDay("00:00")).toBe(true);
      expect(isValidTimeOfDay("23:59")).toBe(true);
      expect(isValidTimeOfDay("")).toBe(false);
      expect(isValidTimeOfDay("24:00")).toBe(false);
      expect(isValidTimeOfDay("9:00")).toBe(false);
      expect(isValidTimeOfDay("09:0")).toBe(false);
    });
  });
});
