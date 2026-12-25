import { expect, it } from "vitest";
import { MockPictures } from "./dev-dashboard-pictures";
import { dashboardWith } from "./test-support";

/** The harness has to forget and outdate pictures as `thumbnails.py` does. */

const dashboard = { ...dashboardWith(), id: "a", updatedAt: "monday" };

it("has no picture for a dashboard that was turned", async () => {
  const pictures = new MockPictures(() => "url", false);
  await pictures.answer(dashboard, true);
  const display = { ...dashboard.display, rotation: 180 as const };

  expect(await pictures.answer({ ...dashboard, display }, false)).toEqual({
    picture: null,
    display: null,
    isCurrent: false,
  });
});

it("has an older picture after a reload, also when it was drawn meanwhile", async () => {
  const pictures = new MockPictures(() => "url", true);
  const drawing = pictures.answer(dashboard, true);
  pictures.reload();
  pictures.finish();

  expect(await drawing).toMatchObject({ picture: "url", isCurrent: false });
  expect(await pictures.answer(dashboard, false)).toEqual(await drawing);
});
