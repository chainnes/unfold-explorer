export function createHud(handlers) {
  const crumbs = document.getElementById('crumbs');
  const inspector = {
    kicker: document.getElementById('ins-kicker'),
    title: document.getElementById('ins-title'),
    summary: document.getElementById('ins-summary'),
    detail: document.getElementById('ins-detail'),
    specs: document.getElementById('ins-specs'),
    notes: document.getElementById('ins-notes'),
    actions: document.getElementById('ins-actions'),
    outline: document.getElementById('ins-outline'),
    noteLabel: document.getElementById('note-editor'),
    note: document.getElementById('note-text'),
  };
  const search = document.getElementById('search');
  const suggestions = document.getElementById('suggestions');
  const explode = document.getElementById('explode');
  const toast = document.getElementById('toast');
  const help = document.getElementById('help');
  const drop = document.getElementById('drop');
  const pip = document.getElementById('pip');
  const pipBadge = document.getElementById('pip-badge');
  const pipError = document.getElementById('pip-error');
  const voicePill = document.getElementById('voice-pill');
  const voiceText = document.getElementById('voice-text');
  const reticle = document.getElementById('reticle');
  const labels = document.getElementById('labels');
  const labelPool = new Map();
  let toastTimer = 0;
  let noteNodeId = null;

  document.getElementById('search-form').addEventListener('submit', (event) => {
    event.preventDefault();
    suggestions.hidden = true;
    search.blur();
    handlers.search(search.value);
  });
  search.addEventListener('focus', () => renderSuggestions(search.value));
  search.addEventListener('input', () => renderSuggestions(search.value));
  document.addEventListener('pointerdown', (event) => {
    if (!event.target.closest('#search-form')) suggestions.hidden = true;
  });

  explode.addEventListener('input', () => {
    handlers.explode(Number(explode.value) / 1000);
  });

  document.querySelectorAll('[data-scene]').forEach((button) => {
    button.addEventListener('click', () => handlers.scene(button.dataset.scene));
  });
  document.getElementById('btn-upload').addEventListener('click', () => document.getElementById('file').click());
  document.getElementById('file').addEventListener('change', (event) => {
    const file = event.target.files?.[0];
    if (file) handlers.file(file);
    event.target.value = '';
  });
  document.getElementById('btn-hand').addEventListener('click', () => handlers.hand());
  document.getElementById('btn-voice').addEventListener('click', () => handlers.voice());
  document.getElementById('btn-help').addEventListener('click', () => openHelp());
  help.addEventListener('cancel', (event) => {
    event.preventDefault();
    closeHelp();
  });
  inspector.note.addEventListener('input', () => {
    handlers.note(inspector.note.value, noteNodeId);
  });

  function renderSuggestions(query) {
    const q = query.trim().toLowerCase();
    const items = handlers.suggestions().filter((name) => !q || name.toLowerCase().includes(q)).slice(0, 6);
    suggestions.innerHTML = '';
    if (!items.length) {
      suggestions.hidden = true;
      return;
    }
    items.forEach((name) => {
      const li = document.createElement('li');
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = name;
      button.addEventListener('click', () => {
        search.value = name;
        suggestions.hidden = true;
        handlers.search(name);
      });
      li.append(button);
      suggestions.append(li);
    });
    suggestions.hidden = false;
  }

  function setBreadcrumb(items) {
    crumbs.innerHTML = '';
    items.forEach((item, index) => {
      if (index) {
        const sep = document.createElement('span');
        sep.className = 'sep';
        sep.textContent = '›';
        crumbs.append(sep);
      }
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = item.label;
      if (item.current) button.setAttribute('aria-current', 'page');
      button.addEventListener('click', () => handlers.crumb(index));
      crumbs.append(button);
    });
  }

  function setInspector(model) {
    inspector.kicker.textContent = model.kicker || 'Unfold';
    inspector.title.textContent = model.title || '';
    inspector.summary.textContent = model.summary || '';
    inspector.detail.textContent = model.detail || '';
    inspector.specs.innerHTML = '';
    (model.specs || []).forEach((spec) => {
      const dt = document.createElement('dt');
      const dd = document.createElement('dd');
      dt.textContent = spec.k;
      dd.textContent = spec.v;
      inspector.specs.append(dt, dd);
    });
    inspector.notes.innerHTML = '';
    (model.notes || []).forEach((note) => {
      const li = document.createElement('li');
      li.textContent = note;
      inspector.notes.append(li);
    });
    inspector.actions.innerHTML = '';
    if (model.canDive) {
      const dive = document.createElement('button');
      dive.type = 'button';
      dive.className = 'primary';
      dive.textContent = 'Dive in';
      dive.addEventListener('click', () => handlers.dive());
      inspector.actions.append(dive);
    }
    if (model.canBack) {
      const back = document.createElement('button');
      back.type = 'button';
      back.textContent = 'Step back';
      back.addEventListener('click', () => handlers.back());
      inspector.actions.append(back);
    }
    inspector.outline.innerHTML = '';
    (model.outline || []).forEach((part) => {
      const li = document.createElement('li');
      const button = document.createElement('button');
      button.type = 'button';
      button.className = part.active ? 'active' : '';
      button.textContent = part.name;
      if (part.dive) {
        const small = document.createElement('small');
        small.textContent = 'Opens further';
        button.append(small);
      }
      button.addEventListener('click', () => handlers.outline(part.id));
      button.addEventListener('dblclick', (event) => {
        event.preventDefault();
        handlers.outline(part.id, true);
      });
      li.append(button);
      inspector.outline.append(li);
    });
    noteNodeId = model.noteId || null;
    inspector.noteLabel.hidden = !model.annotatable;
    if (model.annotatable && document.activeElement !== inspector.note) {
      inspector.note.value = model.note || '';
    }
  }

  function setLabels(items) {
    const seen = new Set();
    items.forEach((item) => {
      seen.add(item.id);
      let button = labelPool.get(item.id);
      if (!button) {
        button = document.createElement('button');
        button.type = 'button';
        button.className = 'callout';
        button.addEventListener('click', (event) => {
          event.stopPropagation();
          handlers.label(item.id, false);
        });
        button.addEventListener('dblclick', (event) => {
          event.stopPropagation();
          event.preventDefault();
          handlers.label(item.id, true);
        });
        labels.append(button);
        labelPool.set(item.id, button);
      }
      button.hidden = false;
      button.textContent = item.name;
      button.classList.toggle('is-hot', !!item.hot);
      button.style.left = `${item.x}px`;
      button.style.top = `${item.y}px`;
    });
    labelPool.forEach((button, id) => {
      if (!seen.has(id)) button.hidden = true;
    });
  }

  function setExplode(value) {
    if (document.activeElement === explode) return;
    explode.value = String(Math.round(value * 1000));
  }

  function setScene(id) {
    document.querySelectorAll('[data-scene]').forEach((button) => {
      button.setAttribute('aria-selected', button.dataset.scene === id ? 'true' : 'false');
    });
  }

  function setHand(on) {
    const button = document.getElementById('btn-hand');
    button.setAttribute('aria-pressed', on ? 'true' : 'false');
    pip.hidden = !on;
    pip.classList.toggle('open', on);
  }

  function setGesture(text) {
    pipBadge.textContent = text;
    pipError.hidden = true;
  }

  function setHandError(message) {
    pip.hidden = false;
    pip.classList.add('open');
    pipError.hidden = false;
    pipError.textContent = message;
    pipBadge.textContent = 'Camera unavailable';
  }

  function setVoice(on) {
    document.getElementById('btn-voice').setAttribute('aria-pressed', on ? 'true' : 'false');
    voicePill.hidden = !on;
  }

  function setTranscript(text) {
    voiceText.textContent = text || 'Listening';
  }

  function setReticle(x, y, visible) {
    reticle.hidden = !visible;
    if (!visible) return;
    reticle.style.left = `${x}px`;
    reticle.style.top = `${y}px`;
  }

  function showDrop(on) { drop.hidden = !on; }

  function showToast(text) {
    toast.hidden = false;
    toast.textContent = text;
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => { toast.hidden = true; }, 2600);
  }

  function openHelp() { help.showModal(); }
  function closeHelp() { if (help.open) help.close(); }
  function helpOpen() { return help.open; }
  function isTyping() {
    const el = document.activeElement;
    return el === search || el === inspector.note;
  }

  return {
    setBreadcrumb,
    setInspector,
    setLabels,
    setExplode,
    setScene,
    setHand,
    setGesture,
    setHandError,
    setVoice,
    setTranscript,
    setReticle,
    showDrop,
    showToast,
    openHelp,
    closeHelp,
    helpOpen,
    isTyping,
  };
}
