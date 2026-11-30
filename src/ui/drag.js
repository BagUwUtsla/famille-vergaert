// Déplacement de l'arbre à la souris (cliquer-glisser). Au doigt, le défilement natif suffit.
export function enableDragScroll(el) {
  let start = null;
  let moved = false;

  el.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse' || e.button !== 0 || e.target.closest('button, select, input')) return;
    start = { x: e.clientX, y: e.clientY, left: el.scrollLeft, top: el.scrollTop, id: e.pointerId };
    moved = false;
  });
  el.addEventListener('pointermove', (e) => {
    if (!start) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    if (!moved && Math.hypot(dx, dy) < 5) return;
    if (!moved) { moved = true; el.setPointerCapture(start.id); el.classList.add('dragging'); }
    el.scrollLeft = start.left - dx;
    el.scrollTop = start.top - dy;
  });
  const end = () => { start = null; el.classList.remove('dragging'); };
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
  // Un glisser ne doit pas ouvrir la fiche de la carte sous la souris.
  el.addEventListener('click', (e) => {
    if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; }
  }, true);
}
