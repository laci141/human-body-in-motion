# Changelog

## 2026-12-26

### Added
- Interactive 3D page: elbow, knee, squat, tiptoe, walking and push-up, plus a mode where the visitor moves the joints.
- Muscles that shorten and thicken or stretch, with length gauges, tendons, joint cartilage and menisci.
- Turning, zooming and panning by mouse and touch, three layers, names in Hungarian and Latin for every bone and muscle.
- Click a bone or muscle: the left panel tells where it starts, where it attaches, its nerve or place, and one thing worth knowing (`details.js`).
- Layout for phone and desktop, with glass panels.
- Export script for the model, tests, model licence and settings for Cloudflare Workers.

### Changed
- Shorter rests at the ends of the movements, so they flow into the next round.

### Fixed
- The movement runs until the pause button is pressed: it no longer stays stopped after touching the timeline, changing the movement, or with reduced motion set in the system.
- Elbow, knee, squat, tiptoe and push-up stood still after the first round while the timeline went on: every round now moves the body.
