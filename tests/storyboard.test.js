import assert from 'node:assert/strict';
import test from 'node:test';
import { storyboard } from '../src/modules/save/storyboard.js';

const scene = (start, dur, line, props = []) => ({ start, dur, line, props });
const board = {
  title: 'A & B </title><script>alert(1)</script>',
  duration: 8.5,
  scenes: [
    scene(0, 4, 'Read <img src=x> & listen.'),
    scene(4, 4, 'مرحبا بالعالم', [{ start: 3.6 }]),
    scene(8, 2, 'A short ending.'),
    scene(10, 2, 'Past the cut.'),
  ],
};

function setup(t) {
  const frames = [];
  const progress = [];
  const controller = new AbortController();
  const canvases = [];
  const document = {
    createElement(tag) {
      assert.equal(tag, 'canvas');
      const canvas = {
        getContext: () => ({
          canvas,
          drawImage: (source) => {
            canvas.picture = source.picture;
          },
        }),
        toDataURL: (type) => `data:${type};base64,${btoa(canvas.picture)}`,
      };
      canvases.push(canvas);
      return canvas;
    },
  };
  const original = globalThis.document;
  globalThis.document = document;
  t.after(() => {
    globalThis.document = original;
  });
  const options = {
    board,
    width: 1080,
    height: 1920,
    signal: controller.signal,
    drawFrame(ctx, time) {
      frames.push(time);
      ctx.canvas.picture = String(time);
    },
    onProgress: (value) => progress.push(value),
  };
  return { options, frames, progress, controller, canvases };
}

test('the printable file keeps text inert and each picture inside its scene and the reel', async (t) => {
  const { options, frames, progress, canvases } = setup(t);
  const file = await storyboard(options);
  const html = await file.text();
  assert.equal(file.type, 'text/html;charset=utf-8');
  assert.equal(frames.length, 3);
  assert.ok(frames[0] > 0 && frames[0] < 4);
  assert.ok(frames[1] > 7.6 && frames[1] < 8);
  assert.ok(frames[2] > 8 && frames[2] < 8.5);
  assert.deepEqual(progress, [1 / 3, 2 / 3, 1]);
  assert.equal(canvases.length, 2);
  assert.deepEqual([canvases[1].width, canvases[1].height], [360, 640]);
  assert.deepEqual(
    [...html.matchAll(/src="data:image\/jpeg;base64,([^"]+)"/g)].map((m) => Number(atob(m[1]))),
    frames,
  );
  assert.match(html, /Scene 3 · 00:08.000 – 00:08.500/);
  assert.match(html, /Read &lt;img src=x&gt; &amp; listen\./);
  assert.match(html, /dir="auto">مرحبا بالعالم/);
  assert.doesNotMatch(html, /<script>|Past the cut|src="https?:/);
});

test('a changed reel cancels the sheet even when a video frame is still being read', async (t) => {
  const { options, controller, progress } = setup(t);
  options.drawFrame = async () => controller.abort();
  await assert.rejects(storyboard(options), { name: 'AbortError' });
  assert.deepEqual(progress, []);
});

test('a bad frame stops the download instead of repeating the previous picture', async (t) => {
  const { options, progress } = setup(t);
  const render = options.drawFrame;
  options.drawFrame = (ctx, time) => {
    if (time > 4) throw new Error('No frame');
    render(ctx, time);
  };
  await assert.rejects(storyboard(options), /No frame/);
  assert.deepEqual(progress, [1 / 3]);
});
