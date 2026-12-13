// Mouse and keyboard. Canvas pixels are converted back to the 1280x720 stage,
// then the topmost hit region registered by render.js wins.
export function attachInput(canvas, G, view, onAction) {
  const toStage = (event) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) * (canvas.width / rect.width) - view.ox) / view.scale,
      y: ((event.clientY - rect.top) * (canvas.height / rect.height) - view.oy) / view.scale,
    };
  };
  canvas.addEventListener('pointermove', (event) => { G.hover = toStage(event); });
  canvas.addEventListener('pointerleave', () => { G.hover = null; });
  canvas.addEventListener('pointerdown', (event) => {
    const p = toStage(event);
    G.hover = p;
    for (let i = G.hits.length - 1; i >= 0; i--) {
      const h = G.hits[i];
      if (p.x >= h.x && p.x <= h.x + h.w && p.y >= h.y && p.y <= h.y + h.h) {
        onAction(h.action, h.data);
        return;
      }
    }
    // Clicking empty sea cancels aiming.
    G.selectedCard = -1;
    G.selectedPotion = -1;
  });
  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if (key >= '1' && key <= '9' && G.screen === 'combat' && !G.modal) {
      onAction('card', { idx: Number(key) - 1 });
    } else if ((key === 'e' || key === ' ') && G.screen === 'combat' && !G.modal) {
      event.preventDefault();
      onAction('endTurn');
    } else if (key === 'd' && G.run) {
      onAction('deck');
    } else if (key === 'm') {
      onAction('mute');
    } else if (key === 'r' && G.screen === 'end') {
      onAction('restart');
    } else if (key === 'enter' && G.screen === 'title') {
      onAction('start');
    } else if (key === 'escape' || key === 'p') {
      if (G.modal || G.pickMode) onAction('closeModal');
      else if (G.run && G.screen !== 'title' && G.screen !== 'end') onAction('pause');
    }
  });
}
