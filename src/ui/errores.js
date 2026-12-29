// Lleva al primer dato que falta, con el cursor puesto si se escribe.
export const irAlError = form => requestAnimationFrame(() => {
  const x = form?.querySelector('.con-error, .msj-error');
  if (!x) return;
  x.querySelector('input,textarea,select')?.focus({ preventScroll: true });
  x.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
});
