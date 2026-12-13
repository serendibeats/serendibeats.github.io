'use strict';
const $ = s => document.querySelector(s);
const viewer = $('#viewer');
const pairs = [...document.querySelectorAll('button.pair')];
let current = -1;
function enlarge(button) {
  current = pairs.indexOf(button);
  const pair = current >= 0;
  const roster = !!button.closest('.roster-shot');
  viewer.classList.toggle('roster-view',roster);
  $('#paging').hidden = !pair;
  $('#counter').textContent = pair ? (current + 1) + ' / ' + pairs.length : '';
  $('#caption').textContent = pair ? button.dataset.name + ' · 만화 원작과 게임 도트'
    : roster ? '캐릭터 148종 · 보패 100종' : button.querySelector('img').alt;
  const content = pair ? document.createElement('div') : button.querySelector('img').cloneNode();
  if (pair) {
    content.className = 'pair';
    for (const el of button.querySelectorAll('img,.arrow')) {
      const copy = el.cloneNode(true);
      if (copy.tagName === 'IMG') copy.loading = 'eager';
      content.append(copy);
    }
  } else {
    const src = button.querySelector('img');
    content.loading = 'eager';
    content.src = src.currentSrc || src.src;
    content.removeAttribute('width');
    content.removeAttribute('height');
  }
  $('#large').replaceChildren(content);
  if (!viewer.open) viewer.showModal();
  $('#large').scrollTo(0,0);
}
for (const button of document.querySelectorAll('button.zoom,button.pair')) button.onclick = () => enlarge(button);
function advance(step) {
  if (current >= 0) enlarge(pairs[(current + pairs.length + step) % pairs.length]);
}
$('#prev').onclick = () => advance(-1);
$('#next').onclick = () => advance(1);
viewer.addEventListener('keydown', e => {
  if (e.key === 'ArrowRight') advance(1);
  if (e.key === 'ArrowLeft') advance(-1);
});
$('#close').onclick = () => viewer.close();
viewer.addEventListener('click', e => { if (e.target === viewer) viewer.close(); });

const comparison = $('#comparison');
const portraitClip = matchMedia('(max-width:720px)');
function updatePoster(){
  const phone = comparison.currentSrc ? comparison.currentSrc.includes('comparison-phone') : portraitClip.matches;
  comparison.poster = phone ? 'media/comparison-phone.jpg' : 'media/comparison.jpg';
}
comparison.addEventListener('loadedmetadata',updatePoster);
portraitClip.addEventListener('change',updatePoster);
updatePoster();
const videos = [...document.querySelectorAll('video')];
for (const video of videos) {
  video.addEventListener('play', () => {
    for (const other of videos) if (other !== video) other.pause();
  });
}

// The standalone game also works without the article, including on a project subpath.
const playable = $('#playable');
const expand = $('#expand');
const stopClips = () => videos.forEach(video => video.pause());
playable.addEventListener('focus',stopClips);
window.addEventListener('blur', () => {
  if (document.activeElement === playable) stopClips();
});
const playPanel = $('#play');
const touchLayout = matchMedia('(max-width:930px), (pointer:coarse)');
const jump = $('.jump');
let returnTo = jump;
function setPanel(active) {
  const wasOpen = playPanel.classList.contains('in-window');
  playPanel.classList.toggle('in-window',active);
  expand.textContent = active ? '← 글로 돌아가기' : touchLayout.matches ? '크게 하기' : document.fullscreenEnabled ? '전체 화면' : '화면 확대';
  expand.setAttribute('aria-expanded',String(active));
  if (active) {
    stopClips();
    playable.loading = 'eager';
    expand.focus({preventScroll:true});
  } else if(wasOpen) {
    returnTo.focus({preventScroll:true});
  }
}
function launch(from) {
  returnTo=from;
  if(location.hash!=='#game') history.pushState({openedGame:true},'', '#game');
  setPanel(true);
}
function returnToArticle() {
  if(history.state?.openedGame) history.back();
  else {
    history.replaceState(null,'',location.pathname+location.search);
    setPanel(false);
  }
}
function exitWindow(event) {
  if (event.key === 'Escape' && playPanel.classList.contains('in-window') &&
      !event.target.ownerDocument?.querySelector('dialog[open]')) returnToArticle();
}
document.addEventListener('keydown',exitWindow);
window.addEventListener('popstate',()=>setPanel(location.hash==='#game'));
jump.addEventListener('click',e=>{
  if(!touchLayout.matches || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey)return;
  e.preventDefault();
  launch(jump);
});
expand.hidden = false;
setPanel(location.hash==='#game');
expand.onclick = async () => {
  if (playPanel.classList.contains('in-window')) return returnToArticle();
  stopClips();
  if (!touchLayout.matches && document.fullscreenEnabled && playable.requestFullscreen) {
    try {
      await playable.requestFullscreen();
      playable.focus();
      return;
    } catch { /* Use the in-page player when fullscreen is unavailable. */ }
  }
  launch(expand);
};

// The board changes height when the inventory or party layout changes.
// Local file previews can be opaque origins, so keep the CSS fallback there.
let sizeWatcher;
function connectGame() {
  const game = playable.contentDocument?.getElementById('game');
  if (!game || !window.ResizeObserver) return;
  sizeWatcher?.disconnect();
  const fit = () => {
    if (document.fullscreenElement === playable || playPanel.classList.contains('in-window')) return;
    const height = playable.clientWidth <= 930 ? Math.ceil(game.getBoundingClientRect().height) + 8 + 'px' : '';
    if (height !== playable.style.height) playable.style.height = height;
  };
  // Measure after a layout pass, not in the same pass that resizes the iframe.
  let frame;
  sizeWatcher = new ResizeObserver(() => {
    cancelAnimationFrame(frame);
    frame=requestAnimationFrame(fit);
  });
  sizeWatcher.observe(game);
  frame=requestAnimationFrame(fit);
  game.addEventListener('pointerdown',stopClips);
  game.ownerDocument.addEventListener('keydown',exitWindow);
}
playable.addEventListener('load',connectGame);
connectGame();
