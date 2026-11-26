// Playback over a list of states. An algorithm is run once, up front, and every
// state is kept, so stepping backwards is as simple as stepping forwards.
// No page code here: the check script uses it too.

export function createPlayer(length, onChange) {
  let index = 0;
  let delay = 900;
  let timer = null;

  const notify = () => onChange({ index, playing: timer !== null, length });

  function stop() {
    clearTimeout(timer);
    timer = null;
  }

  function move(to) {
    index = Math.max(0, Math.min(length - 1, to));
  }

  function tick() {
    move(index + 1);
    if (index === length - 1) stop();
    else timer = setTimeout(tick, delay);
    notify();
  }

  const player = {
    get index() {
      return index;
    },
    play() {
      if (timer !== null) return;
      if (index === length - 1) index = 0; // play again from the start
      timer = setTimeout(tick, delay);
      notify();
    },
    pause() {
      stop();
      notify();
    },
    toggle() {
      if (timer === null) player.play();
      else player.pause();
    },
    // Moving by hand stops the playback.
    seek(to) {
      stop();
      move(to);
      notify();
    },
    next: () => player.seek(index + 1),
    previous: () => player.seek(index - 1),
    reset: () => player.seek(0),
    setDelay(ms) {
      delay = ms;
      if (timer !== null) {
        stop();
        timer = setTimeout(tick, delay);
      }
    },
    destroy: stop,
  };
  return player;
}
