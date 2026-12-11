export function createKeyboard({ isTyping, helpOpen, handlers }) {
  function onKeyDown(event) {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const key = event.key;
    if (isTyping() && key !== 'Escape') return;
    if (key === '?' || (event.shiftKey && key === '/')) {
      event.preventDefault();
      handlers.help();
      return;
    }
    if (helpOpen() && key === 'Escape') {
      event.preventDefault();
      handlers.closeHelp();
      return;
    }
    if (event.repeat && [' ', 'Enter', 'h', 'H', 'v', 'V', '1', '2', '3'].includes(key)) return;
    switch (key) {
      case ' ':
        event.preventDefault();
        handlers.toggleExplode();
        break;
      case 'ArrowLeft':
        event.preventDefault();
        handlers.orbit(0.08, 0);
        break;
      case 'ArrowRight':
        event.preventDefault();
        handlers.orbit(-0.08, 0);
        break;
      case 'ArrowUp':
        event.preventDefault();
        handlers.orbit(0, -0.06);
        break;
      case 'ArrowDown':
        event.preventDefault();
        handlers.orbit(0, 0.06);
        break;
      case '+':
      case '=':
        event.preventDefault();
        handlers.bumpExplode(0.08);
        break;
      case '-':
      case '_':
        event.preventDefault();
        handlers.bumpExplode(-0.08);
        break;
      case 'Enter':
        event.preventDefault();
        handlers.dive();
        break;
      case 'Backspace':
      case 'Escape':
        event.preventDefault();
        handlers.back();
        break;
      case '1':
        handlers.scene('drone');
        break;
      case '2':
        handlers.scene('universe');
        break;
      case '3':
        handlers.scene('heart');
        break;
      case 'h':
      case 'H':
        handlers.hand();
        break;
      case 'v':
      case 'V':
        handlers.voice();
        break;
      default:
        break;
    }
  }

  window.addEventListener('keydown', onKeyDown);
  return () => window.removeEventListener('keydown', onKeyDown);
}
