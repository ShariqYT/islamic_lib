# Mobile player

## Mobile fixes
- Lyrics following computes a container-relative target using bounding rectangles and current scrollTop. It no longer assumes offsetTop belongs to the lyrics scroller. Scrolling by touch/wheel/keyboard pauses following for four seconds. Outer sheet/page scroll anchoring is disabled locally.
- Fullscreen playback uses the dynamic viewport height, safe-area padding and a scrollable layout. Artwork cannot shrink/stretch out of its square box. Long titles wrap. Lyrics retain their own scroller; small screens can scroll to transport/tabs.
- The mobile mini player accepts deliberate downward touch swipes (56px minimum, primarily vertical) to stop playback and clear/close the queue, matching its existing Close action. It ignores sliders, taps, horizontal/upward movements and pointer cancellation. An explicit mobile Close button remains available.
- Profile menus are capped by both Radix's available height and the dynamic viewport, with internal touch scrolling. Mobile navigation reserves clearance above the docked player.
- GSAP layout refresh is deferred while the fullscreen player locks the document, as it already is for Radix scroll locks.
