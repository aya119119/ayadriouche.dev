// A tiny shared event bus so the separate modules (rooms, universe, toolkit,
// music) can talk without importing each other directly.

const listeners = new Map();

export const bus = {
  state: {
    webgl: null, // true once the 3D universe runs, false if unavailable
    room: null,
    parent: null
  },
  on(type, fn) {
    if (!listeners.has(type)) listeners.set(type, new Set());
    listeners.get(type).add(fn);
    return () => listeners.get(type).delete(fn);
  },
  emit(type, detail) {
    (listeners.get(type) || []).forEach((fn) => fn(detail));
  }
};

// Mirror room changes from rooms.js into the shared state.
function readRoom() {
  const active = document.querySelector('.room.is-active');
  bus.state.room = active ? active.dataset.room : null;
  bus.state.parent = active ? active.dataset.parent || null : null;
}
window.addEventListener('room:change', () => {
  readRoom();
  bus.emit('room', { id: bus.state.room, parent: bus.state.parent });
});
readRoom();
