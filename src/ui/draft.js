// Keeps what somebody was writing when they look around in the directory, and brings it back when they return.
import * as reel from '../conductor.js';
import { $ } from './page.js';

export function startDraft({ box, music, voice, captions, resume }) {
  const work = resume && reel.draft();
  if (work) {
    box.setScript(work.script, work.recording);
    if (work.asIs) box.asIs = true;
    if (work.look) box.pick(work.look, work.from);
    music.restore(work.mood);
    if (work.captions !== undefined) captions.restore(work.captions);
    $('#endline').checked = work.endLine;
    voice.restore(work.recording ? '' : work.voice);
  }
  addEventListener('pagehide', () => {
    if (document.body.classList.contains('guest')) return; // somebody else's reel
    reel.keepDraft({
      script: box.script,
      look: box.look,
      mood: music.mood,
      voice: voice.picked,
      from: box.from,
      asIs: box.asIs,
      captions: captions.picked,
      endLine: $('#endline').checked,
      recording: box.filming ? (box.clips?.map(({ audio }) => audio.duration) ?? box.recording) : undefined,
    });
  });
}
