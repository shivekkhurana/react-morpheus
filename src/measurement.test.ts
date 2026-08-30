import { describe, expect, test } from "bun:test";

import { getPanelVisualStyle } from "./measurement.js";

describe("getPanelVisualStyle", () => {
  test("captures every surface property animated by the shell", () => {
    expect(
      getPanelVisualStyle({
        backgroundColor: "rgb(8, 51, 68)",
        borderColor: "rgb(34, 211, 238)",
        borderRadius: "32px",
        borderStyle: "solid",
        borderWidth: "8px",
      }),
    ).toEqual({
      backgroundColor: "rgb(8, 51, 68)",
      borderColor: "rgb(34, 211, 238)",
      borderRadius: "32px",
      borderStyle: "solid",
      borderWidth: "8px",
    });
  });
});
