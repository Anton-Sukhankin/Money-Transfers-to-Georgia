export function screenScroller(scope) {
  return scope?.querySelector('[data-screen-scroll]') ?? document.scrollingElement;
}
