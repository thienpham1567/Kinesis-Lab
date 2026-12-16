/**
 * Keep the page scrollable past a 3D canvas: a vertical swipe or a plain wheel
 * scrolls the page until the user presses on the model; from then until the
 * pointer leaves it, the plain wheel zooms. A horizontal drag rotates; pinch and
 * Ctrl/⌘ + wheel (which is also how trackpads report pinch) always zoom. Call after creating
 * OrbitControls, which sets touch-action:none. A `[data-free-rotate="true"]` ancestor restores full touch
 * rotation (see globals.css).
 */
export function scrollFriendlyCanvas(canvas: HTMLCanvasElement) {
  canvas.style.touchAction = "pan-y";
  let engaged = false;
  canvas.addEventListener("pointerdown", () => (engaged = true));
  canvas.addEventListener("pointerleave", () => (engaged = false));
  canvas.addEventListener(
    "wheel",
    (event) => {
      if (!engaged && !event.ctrlKey && !event.metaKey)
        event.stopImmediatePropagation();
    },
    { capture: true },
  );
}
