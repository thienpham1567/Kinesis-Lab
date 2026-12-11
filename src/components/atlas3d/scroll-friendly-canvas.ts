/**
 * Keep the page scrollable past a 3D canvas: a vertical swipe or a plain wheel
 * scrolls the page; a horizontal drag rotates; pinch and Ctrl/⌘ + wheel
 * (which is also how trackpads report pinch) zoom. Call after creating
 * OrbitControls, which sets touch-action:none. A `[data-free-rotate="true"]` ancestor restores full touch
 * rotation (see globals.css).
 */
export function scrollFriendlyCanvas(canvas: HTMLCanvasElement) {
  canvas.style.touchAction = "pan-y";
  canvas.addEventListener(
    "wheel",
    (event) => {
      if (!event.ctrlKey && !event.metaKey) event.stopImmediatePropagation();
    },
    { capture: true },
  );
}
