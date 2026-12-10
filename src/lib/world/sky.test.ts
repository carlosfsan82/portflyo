import { describe, expect, test } from "vite-plus/test";
import {
  GREETING_HOURS,
  SKY_KEYFRAMES,
  TIME_LABEL_HOURS,
  greetingAt,
  localHour,
  parseHourParam,
  SKY_SUN_SWITCH_HOUR,
  skyAt,
  sunSide,
  timeLabel,
} from "./sky";

describe("skyAt", () => {
  const values = ({ multiply, warm, vignette }: (typeof SKY_KEYFRAMES)[number]) => ({
    multiply,
    warm,
    vignette,
  });

  test.each(SKY_KEYFRAMES.slice(0, -1).map((kf) => [kf.hour, kf] as const))(
    "exact at keyframe %s",
    (hour, kf) => {
      expect(skyAt(hour)).toEqual(values(kf));
    },
  );

  test.each(SKY_KEYFRAMES.slice(1).map((b, i) => [SKY_KEYFRAMES[i].hour, b.hour, i] as const))(
    "halfway between %s and %s",
    (_, __, i) => {
      const a = SKY_KEYFRAMES[i];
      const b = SKY_KEYFRAMES[i + 1];
      const sky = skyAt((a.hour + b.hour) / 2);
      sky.multiply.forEach((c, j) => expect(c).toBeCloseTo((a.multiply[j] + b.multiply[j]) / 2, 9));
      expect(sky.warm).toBeCloseTo((a.warm + b.warm) / 2, 9);
      expect(sky.vignette).toBeCloseTo((a.vignette + b.vignette) / 2, 9);
    },
  );

  test("halfway between 0 and 4.5, by hand", () => {
    const sky = skyAt(2.25);
    expect(sky.multiply[0]).toBeCloseTo(122, 9);
    expect(sky.multiply[1]).toBeCloseTo(134, 9);
    expect(sky.multiply[2]).toBeCloseTo(205, 9);
    expect(sky.warm).toBe(0);
    expect(sky.vignette).toBeCloseTo(0.4, 9);
  });

  test("0 equals 24, and both equal the last keyframe", () => {
    expect(skyAt(24)).toEqual(skyAt(0));
    expect(skyAt(0)).toEqual(values(SKY_KEYFRAMES[SKY_KEYFRAMES.length - 1]));
  });

  test.each([
    [-1, 23],
    [-0.5, 23.5],
    [-24, 0],
    [25, 1],
    [30.5, 6.5],
    [48, 0],
  ])("hour %s wraps to %s", (hour, wrapped) => {
    expect(skyAt(hour)).toEqual(skyAt(wrapped));
  });
});

describe("timeLabel", () => {
  const [sunrise, daytime, golden, dusk, night] = TIME_LABEL_HOURS;
  const e = 1e-9;

  test.each([
    [sunrise - e, "Night · 4:59 am"],
    [sunrise, "Sunrise · 5:00 am"],
    [daytime - e, "Sunrise · 7:29 am"],
    [daytime, "Daytime · 7:30 am"],
    [golden - e, "Daytime · 3:59 pm"],
    [golden, "Golden hour · 4:00 pm"],
    [dusk - e, "Golden hour · 7:29 pm"],
    [dusk, "Dusk · 7:30 pm"],
    [night - e, "Dusk · 8:59 pm"],
    [night, "Night · 9:00 pm"],
    [0, "Night · 12:00 am"],
    [12, "Daytime · 12:00 pm"],
    [18.3, "Golden hour · 6:18 pm"],
    [23.99, "Night · 11:59 pm"],
    [24, "Night · 12:00 am"],
    [-1, "Night · 11:00 pm"],
  ])("hour %s", (hour, label) => {
    expect(timeLabel(hour)).toBe(label);
  });
});

describe("greetingAt", () => {
  const [morning, afternoon, evening] = GREETING_HOURS;
  const e = 1e-9;

  test.each([
    [0, "Up late?"],
    [morning - e, "Up late?"],
    [morning, "Good morning!"],
    [afternoon - e, "Good morning!"],
    [afternoon, "Good afternoon!"],
    [evening - e, "Good afternoon!"],
    [evening, "Good evening!"],
    [23.99, "Good evening!"],
  ])("hour %d", (hour, greeting) => {
    expect(greetingAt(hour)).toBe(greeting);
  });
});

describe("sunSide", () => {
  const e = 1e-9;

  test.each([
    [0, 1],
    [7, 1],
    [SKY_SUN_SWITCH_HOUR - e, 1],
    [SKY_SUN_SWITCH_HOUR, -1],
    [18.3, -1],
    [23.99, -1],
    [24, 1],
    [-1, -1],
    [-13, 1],
    [30, 1],
    [36, -1],
  ])("hour %s", (hour, side) => {
    expect(sunSide(hour)).toBe(side);
  });
});

describe("localHour", () => {
  test("adds minutes and seconds as fractions", () => {
    expect(localHour(new Date(2024, 5, 11, 18, 18, 36))).toBeCloseTo(18.31, 10);
    expect(localHour(new Date(2024, 5, 11, 0, 0, 0))).toBe(0);
  });
});

describe("parseHourParam", () => {
  test("accepts a finite hour in range", () => {
    expect(parseHourParam("?hour=18.3")).toBe(18.3);
    expect(parseHourParam("?debug&hour=0")).toBe(0);
  });

  test.each(["", "?debug", "?hour=", "?hour=NaN", "?hour=-1", "?hour=24", "?hour=abc"])(
    "rejects %j",
    (search) => {
      expect(parseHourParam(search)).toBeNull();
    },
  );
});
