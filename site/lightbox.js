// Screenshots in the case studies open full screen: click (or Enter/Space on a
// focused picture) shows the whole image over a dark backdrop. Close with the
// × button, Escape, or a click outside the picture; focus returns to it.
//
// The pictures are put in by site/site.js once their files are known to
// exist, so new ones are picked up as they appear.

const SELECTOR = '.cs-media img';

function prepare(img) {
  if (img.dataset.zoom) return;
  img.dataset.zoom = '1';
  img.tabIndex = 0;
  img.setAttribute('role', 'button');
  img.setAttribute('aria-label', `Open full screen: ${img.alt || 'screenshot'}`);
}

document.querySelectorAll(SELECTOR).forEach(prepare);
new MutationObserver(() => document.querySelectorAll(SELECTOR).forEach(prepare))
  .observe(document.body, { childList: true, subtree: true });

let box = null;
let opener = null;

function close() {
  if (!box) return;
  const el = box;
  box = null;
  el.classList.remove('is-open');
  document.documentElement.classList.remove('lightbox-open');
  setTimeout(() => el.remove(), 250);
  if (opener) opener.focus({ preventScroll: true });
  opener = null;
}

function open(img) {
  close();
  opener = img;
  box = document.createElement('div');
  box.className = 'lightbox';
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-modal', 'true');
  box.setAttribute('aria-label', img.alt || 'Screenshot');
  const big = document.createElement('img');
  big.src = img.currentSrc || img.src;
  big.alt = img.alt || '';
  const caption = document.createElement('p');
  caption.className = 'lightbox-caption';
  caption.textContent = img.alt || '';
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'lightbox-close';
  button.setAttribute('aria-label', 'Close');
  button.textContent = '×';
  box.append(big, caption, button);
  box.addEventListener('click', (event) => {
    if (event.target !== big) close();
  });
  document.body.append(box);
  document.documentElement.classList.add('lightbox-open');
  requestAnimationFrame(() => box && box.classList.add('is-open'));
  button.focus({ preventScroll: true });
}

document.addEventListener('click', (event) => {
  const img = event.target.closest && event.target.closest(SELECTOR);
  if (img && !box) open(img);
});

document.addEventListener('keydown', (event) => {
  if (box) {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopImmediatePropagation();
      close();
    } else if (event.key === 'Tab') {
      // Only the close button can take focus while the picture is open.
      event.preventDefault();
      box.querySelector('.lightbox-close').focus();
    }
    return;
  }
  const img = event.target.closest && event.target.closest(SELECTOR);
  if (img && (event.key === 'Enter' || event.key === ' ')) {
    event.preventDefault();
    open(img);
  }
}, true);
