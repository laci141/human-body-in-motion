# Human Body in Motion

Interactive 3D animation (in Hungarian) of how muscles and tendons move the bones.

**[Watch it live](https://human-body-in-motion.laszlokasa6.workers.dev)**

![Elbow flexion: the biceps shortens, the triceps stretches](docs/elbow.jpg)

## Movements

| Tab | What it shows |
| --- | --- |
| Könyök | Biceps and triceps work as a pair: one shortens, the other stretches |
| Térd | Cartilage, menisci and the kneecap sliding over the thigh bone |
| Guggolás | Thigh and gluteal muscles stretch while they brake, then push up |
| Lábujjhegy | The calf lifts the heel through the Achilles tendon |
| Járás | Which muscle works in which part of a step |
| Fekvőtámasz | Triceps and the upper part of the chest muscle |
| Te mozgatod | Sliders for shoulder, elbow, hip, knee and ankle |

## Controls

- Drag to turn, wheel or pinch to zoom, right button or two fingers to pan.
- Click a bone or muscle: the left panel gives its name, job, length, attachments, nerve and a useful fact; show only that one, or hide it.
- Space: play or pause; it runs until paused. Left and right arrow: jump. 0: first view. Esc: close the card.

## Change and run

```bash
npm start   # http://localhost:8080
npm test
```

There is no build step: `public/` is the source.

## How it works

- `js/model.js` unpacks the 2.8 MB model and refines it once (Loop subdivision) to about one million triangles, fewer on a phone.
- `js/body.js` works out joints, muscle lengths, thickening at constant volume and the sliding of the belly, for any instant.
- `js/renderer.js` and `js/shaders.js` do the skinning and drawing in WebGL 2, without libraries. Sharpness drops by itself on a slow device.
- `js/motions.js` holds the movements, `js/names.js` the names, `js/details.js` the descriptions, `js/main.js` the page.
- `tools/export_web.py` packs the model from the files of the film pipeline, which is not part of this repository.

Limits: this is a teaching model, not a medical device. Muscle lengths are computed. The muscle
timing in walking is rounded from textbook values. The shoulder is the least exact part.

## Deploy

Cloudflare Workers serves `public/` (`wrangler.jsonc`). With the repository connected in
Workers & Pages, every push to `main` goes live: no build command, deploy command `npx wrangler deploy`.

## Licence

Code: MIT (`LICENSE`). 3D model and pictures of it: CC BY-SA 4.0, with credits in `LICENSE-MODEL.md`.
