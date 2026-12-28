const gameAudio = (() => {
  const audioRoot = new URL('../assets/audio/', document.currentScript.src).href;
  const toggle = document.querySelector('.sound-toggle');
  const music = new Audio(audioRoot + 'clouds.mp3');
  music.preload = 'none';
  music.addEventListener('error', () => {
    music.src = audioRoot + 'clouds.wav';
    playMusic();
  }, { once: true });
  music.loop = true;
  const effects = document.querySelector('.game') ? {
    open: new Audio(audioRoot + 'open.wav'),
    flip: new Audio(audioRoot + 'flip.wav'),
    glow: new Audio(audioRoot + 'glow.wav'),
    star: new Audio(audioRoot + 'star.wav')
  } : {};
  const muteKey = 'pony-sound-muted';
  const timeKey = 'pony-music-time';
  let muted = false;
  let currentEffect;

  function handlePlaybackError(error) {
    if (error.name !== 'AbortError' && error.name !== 'NotAllowedError') {
      console.warn('音频播放失败', error);
    }
  }

  function playMusic() {
    if (muted || document.hidden || !music.paused) return;
    // 直接打开本地页面时，浏览器可能需要第一次点击才能播放。
    music.play().catch(handlePlaybackError);
  }

  function stopEffect() {
    if (currentEffect) currentEffect.pause();
    currentEffect = null;
  }

  function playEffect(name) {
    if (muted || document.hidden) return;
    playMusic();
    stopEffect();
    currentEffect = effects[name];
    currentEffect.currentTime = 0;
    currentEffect.play().catch(handlePlaybackError);
  }

  function updateToggle() {
    toggle.setAttribute('aria-pressed', String(!muted));
    toggle.title = muted ? '开启声音' : '关闭声音';
  }

  toggle.addEventListener('click', () => {
    muted = !muted;
    try {
      localStorage.setItem(muteKey, String(muted));
    } catch {
      // 禁用站点存储时，当前页面仍可静音。
    }
    updateToggle();
    if (muted) {
      music.pause();
      stopEffect();
    } else {
      playMusic();
    }
  });

  window.addEventListener('pageshow', () => {
    try {
      muted = (localStorage.getItem(muteKey) ?? sessionStorage.getItem(muteKey)) === 'true';
      if (sessionStorage.getItem(muteKey) !== null) {
        localStorage.setItem(muteKey, String(muted));
        sessionStorage.removeItem(muteKey);
      }
      music.currentTime = Number(sessionStorage.getItem(timeKey)) || 0;
    } catch {
      // 站点存储不可用时使用页面内设置。
    }
    updateToggle();
    playMusic();
  });
  window.addEventListener('storage', event => {
    if (event.key !== muteKey && event.key !== null) return;
    muted = event.newValue === 'true';
    updateToggle();
    if (muted) {
      music.pause();
      stopEffect();
    } else playMusic();
  });
  window.addEventListener('pagehide', () => {
    music.pause();
    stopEffect();
    try {
      sessionStorage.setItem(timeKey, String(music.currentTime));
    } catch {
      // 音乐播放位置仅用于页面间续播。
    }
  });
  document.addEventListener('pointerdown', event => {
    if (!toggle.contains(event.target)) playMusic();
  });
  document.addEventListener('keydown', event => {
    if (!toggle.contains(event.target)) playMusic();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      music.pause();
      stopEffect();
    } else {
      playMusic();
    }
  });
  return { playEffect, stopEffect };
})();
