// The projects index: every project is listed at once (no arrows to step
// through). Hover and focus effects are pure CSS (styles/refresh.css), and
// hovering a row lights that project's world in 3D (site/site.js,
// [data-project]). This only marks the list as enhanced.

const lab = document.querySelector('[data-lab]');
if (lab) lab.classList.add('lab-ready');
