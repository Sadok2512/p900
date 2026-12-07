const duration = 3000;

export function highlightLiveRow(node: HTMLElement | null, receivedAt?: number) {
  if (!node || receivedAt == null || node.dataset['liveHighlight']) return;
  const elapsed = Math.max(0, Date.now() - receivedAt);
  if (elapsed >= duration) return;
  node.style.animationDelay = `-${elapsed}ms`;
  node.dataset['liveHighlight'] = 'true';
}
