import { useLayoutEffect } from 'react';

// The browser dispatches cancel for its native close request. A Telegram host
// with a BackButton routes its own button through the same current dialog step.
export function useDialogBack(dialogRef) {
  useLayoutEffect(() => {
    const node = dialogRef.current;
    let listening = true;
    let weakCancelDelivered = false;
    let previousFocus = null;
    function back() {
      if (node.open) node.dispatchEvent(new Event('cancel', { cancelable: true }));
    }
    function onKey(event) {
      if (event.key !== 'Escape' || event.isComposing || event.defaultPrevented) return;
      event.preventDefault();
      event.stopPropagation();
      if (!event.repeat) back();
    }
    function onCancel(event) {
      if (!event.cancelable) weakCancelDelivered = true;
    }
    // Browsers can close the native dialog after a second system Back without
    // fresh activation, even when a cancel handler requested a step transition.
    function restoreNativeClose() {
      if (!listening || !node.isConnected || node.open) return;
      node.showModal();
      if (previousFocus?.isConnected && !previousFocus.closest('[inert]')) previousFocus.focus({ preventScroll: true });
      if (!weakCancelDelivered) back();
      weakCancelDelivered = false;
    }
    function beforeToggle(event) {
      if (event.newState !== 'closed') return;
      previousFocus = node.contains(document.activeElement) ? document.activeElement : null;
      queueMicrotask(restoreNativeClose);
    }
    node.addEventListener('keydown', onKey, true);
    node.addEventListener('cancel', onCancel, true);
    node.addEventListener('beforetoggle', beforeToggle);
    node.addEventListener('close', restoreNativeClose);
    const app = window.Telegram?.WebApp;
    const button = app?.isVersionAtLeast && !app.isVersionAtLeast('6.1') ? null : app?.BackButton;
    const wasVisible = button?.isVisible;
    button?.onClick(back);
    button?.show();
    return () => {
      listening = false;
      node.removeEventListener('keydown', onKey, true);
      node.removeEventListener('cancel', onCancel, true);
      node.removeEventListener('beforetoggle', beforeToggle);
      node.removeEventListener('close', restoreNativeClose);
      button?.offClick(back);
      if (!wasVisible) button?.hide();
    };
  }, [dialogRef]);
}
