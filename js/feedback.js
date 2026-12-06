'use strict';
// Tester feedback. "Send feedback" opens a new GitHub issue (a suggestion or bug
// report) with the player's stats already filled in; the tester only writes their
// thoughts and presses Submit. Needs a free GitHub account, so there's also a
// "Copy my playtest stats" button for sending them another way.

const FEEDBACK_URL = 'https://github.com/codename-jamo/lucky-patch/issues/new';

function playtestReport() {
  const s = Game.s, st = s.stats;
  const device = (IS_TOUCH ? 'touch' : 'mouse') + ', ' + innerWidth + '×' + innerHeight +
    (window.AndroidApp ? ', Android app' : / wv\)/.test(navigator.userAgent) ? ', Android app (old)' : ', browser');
  const ups = UPGRADES.filter(u => Game.lv(u.id) > 0).map(u => `${u.name} ${Game.lv(u.id)}`).join(', ') || 'none';
  const crit = CRITTERS.filter(c => s.critters[c.id]).map(c => `${c.name} ×${s.critters[c.id]}`).join(', ') || 'none';
  const meadows = MEADOWS.filter(m => s.unlocked[m.id]).map(m => m.name).join(', ');
  const book = Object.keys(s.book).length;
  return [
    `Lucky Patch playtest (version ${GAME_VERSION})`,
    `Device: ${device}`,
    `Played: ${U.fmtTime(st.playTime)} · replants: ${s.prestiges} · seeds: ${s.seeds}`,
    `Luck now: ${U.fmt(s.luck)} · this run: ${U.fmt(s.runLuck)} · lifetime: ${U.fmt(st.lifetimeLuck)}`,
    `Lucky found: ${U.fmt(st.found)} (by critters ${U.fmt(st.critterFound)}) · misclicks: ${U.fmt(st.misses)} · best streak: ${st.bestStreak}`,
    `Meadow: ${(MEADOWS.find(m => m.id === s.meadow) || {}).name} · unlocked: ${meadows}`,
    `Upgrades: ${ups}`,
    `Critters: ${crit}`,
    `Clover Book entries: ${book} · achievements: ${Object.keys(s.achievements).length} / ${ACHIEVEMENTS.length}`,
  ].join('\n');
}

function feedbackLink(stats) {
  const body = [
    '**What happened, or what is your idea?**', '', '', '',
    '**Anything confusing, annoying, or really fun?**', '', '', '',
    '<details><summary>Playtest stats (added automatically)</summary>', '', '```', stats, '```', '</details>',
  ].join('\n');
  return `${FEEDBACK_URL}?${new URLSearchParams({ title: 'Feedback: ', labels: 'feedback', body })}`;
}

// Open a web page outside the game. Inside the Android app this hands it to the
// phone's browser (the app's AndroidApp bridge); the first app build has no bridge,
// so there we show the link to copy instead of leaving the game.
function openExternal(url) {
  if (window.AndroidApp && AndroidApp.openExternal) { AndroidApp.openExternal(url); return; }
  if (/ wv\)/.test(navigator.userAgent)) {
    UI.modal('Send feedback', `<p class="hint">This version of the app can't open web pages. Get the newest app from the same link you used before, or copy this link into your browser:</p><textarea readonly id="fb-link"></textarea>`,
      [{ label: 'Copy link', fn: () => copyText(url) }, { label: 'Close' }]);
    $('#fb-link').value = url;
    return;
  }
  window.open(url, '_blank', 'noopener');
}

// Copy text to the clipboard; if that isn't allowed, show it to copy by hand.
async function copyText(text, noteEl) {
  try {
    await navigator.clipboard.writeText(text);
    if (noteEl) noteEl.textContent = 'Copied! Paste it into a message.'; else UI.toast('Copied!');
  } catch (e) {
    UI.modal('Copy this', '<p class="hint">Press and hold to select it all, then copy.</p><textarea readonly id="copy-box"></textarea>', [{ label: 'Close' }]);
    $('#copy-box').value = text;
  }
}
