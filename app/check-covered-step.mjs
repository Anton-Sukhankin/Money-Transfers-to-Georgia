import assert from 'node:assert/strict';

// Inert prevents hit-testing, but a pinned header can still paint above a
// moving layer. Hiding the underlying header must not change a covered pixel.
export async function checkCoveredStep(page, backgroundHeader) {
  const box = await backgroundHeader.boundingBox();
  const visible = page.viewportSize();
  const left = Math.max(0, Math.ceil(box.x));
  const top = Math.max(0, Math.ceil(box.y));
  const clip = { x: left, y: top, width: Math.floor(Math.min(visible.width, box.x + box.width)) - left,
    height: Math.floor(Math.min(visible.height, box.y + box.height)) - top };
  assert.ok(clip.width > 0 && clip.height > 0);
  const settings = { clip, caret: 'hide', scale: 'css' };
  const before = await page.screenshot(settings);
  const previous = await backgroundHeader.evaluate(el => {
    const value = el.style.visibility;
    el.style.visibility = 'hidden';
    return value;
  });
  try {
    assert.ok(before.equals(await page.screenshot(settings)), 'Прежняя шапка полностью закрыта передним шагом');
  } finally {
    await backgroundHeader.evaluate((el, value) => { el.style.visibility = value; }, previous);
  }
}
