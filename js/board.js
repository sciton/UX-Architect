// board.js — Бесконечная доска экранов и автоматические стрелки переходов

const Board = {
  pan: { x: 0, y: 0, scale: 1 },
  isPanning: false,
  panStart: { x: 0, y: 0 },
  draggingScreen: null,
  dragOffset: { x: 0, y: 0 },

  init() {
    this.viewport = document.getElementById('viewport');
    this.canvas = document.getElementById('canvas');
    this.svg = document.getElementById('connections');
    this.screensLayer = document.getElementById('screens-layer');

    this.bindEvents();
    this.updateTransform();
    this.render();
  },

  bindEvents() {
    // Панорамирование фона
    this.viewport.addEventListener('mousedown', (e) => {
      if (e.target !== this.viewport && e.target !== this.canvas) return;
      this.selectScreen(null);
      this.isPanning = true;
      this.panStart = { x: e.clientX - this.pan.x, y: e.clientY - this.pan.y };
    });

    // Двойной клик по фону — создать новый экран
    this.viewport.addEventListener('dblclick', (e) => {
      if (e.target !== this.viewport && e.target !== this.canvas) return;
      const x = (e.clientX - this.pan.x) / this.pan.scale - 110;
      const y = (e.clientY - this.pan.y) / this.pan.scale - 60;
      const scr = Store.addScreen(x, y);
      this.selectScreen(scr.id);
      this.render();
    });

    // Перемещение мыши (перетаскивание экрана или панорамирование)
    window.addEventListener('mousemove', (e) => {
      if (this.draggingScreen) {
        this.draggingScreen.x = Math.round(((e.clientX - this.pan.x) / this.pan.scale - this.dragOffset.x) / 10) * 10;
        this.draggingScreen.y = Math.round(((e.clientY - this.pan.y) / this.pan.scale - this.dragOffset.y) / 10) * 10;
        const card = this.screensLayer.querySelector(`[data-screen-id="${this.draggingScreen.id}"]`);
        if (card) {
          card.style.left = this.draggingScreen.x + 'px';
          card.style.top = this.draggingScreen.y + 'px';
        }
        this.renderEdges();
      } else if (this.isPanning) {
        this.pan.x = e.clientX - this.panStart.x;
        this.pan.y = e.clientY - this.panStart.y;
        this.updateTransform();
      }
    });

    window.addEventListener('mouseup', () => {
      if (this.draggingScreen) {
        Store.save();
        this.draggingScreen = null;
      }
      this.isPanning = false;
    });

    // Зум колесиком мыши
    this.viewport.addEventListener('wheel', (e) => {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.1 : 0.9;
      const newScale = Math.min(Math.max(0.35, this.pan.scale * factor), 2.2);
      this.pan.x = e.clientX - (e.clientX - this.pan.x) * (newScale / this.pan.scale);
      this.pan.y = e.clientY - (e.clientY - this.pan.y) * (newScale / this.pan.scale);
      this.pan.scale = newScale;
      this.updateTransform();
    }, { passive: false });
  },

  updateTransform() {
    this.canvas.style.transform = `translate(${this.pan.x}px, ${this.pan.y}px) scale(${this.pan.scale})`;
    this.viewport.style.backgroundPosition = `${this.pan.x}px ${this.pan.y}px`;
    this.viewport.style.backgroundSize = `${20 * this.pan.scale}px ${20 * this.pan.scale}px`;
  },

  selectScreen(id) {
    Store.selectedScreenId = id;
    const btnEdit = document.getElementById('btn-open-editor');
    const btnDel = document.getElementById('btn-del-screen');
    btnEdit.disabled = !id;
    btnDel.disabled = !id;
    this.render();
  },

  render() {
    this.screensLayer.innerHTML = '';

    Store.data.screens.forEach(scr => {
      const isSelected = Store.selectedScreenId === scr.id;
      const card = document.createElement('div');
      card.dataset.screenId = scr.id;
      card.style.left = scr.x + 'px';
      card.style.top = scr.y + 'px';
      card.className = `absolute w-60 bg-white rounded-xl border-2 shadow-sm cursor-move transition-shadow ${
        isSelected ? 'border-indigo-600 ring-4 ring-indigo-500/15 shadow-md' : 'border-slate-200 hover:border-slate-300'
      }`;

      const linkedData = this.collectScreenDataSources(scr);
      const dataBadges = linkedData.map(ds =>
        `<span class="inline-block text-[10px] bg-amber-50 text-amber-800 border border-amber-200 px-1.5 py-0.5 rounded truncate max-w-full">${DataManager.escape(ds.name)}</span>`
      ).join('');

      card.innerHTML = `
        <div class="px-3.5 py-2.5 border-b border-slate-100 flex items-center justify-between gap-2 bg-slate-50/70 rounded-t-xl">
          <div class="font-semibold text-sm text-slate-800 truncate">${DataManager.escape(scr.title)}</div>
          ${scr.requiresAuth ? '<span title="Требует авторизации" class="text-[10px] bg-slate-200 text-slate-700 px-1.5 py-0.5 rounded font-medium shrink-0">🔒 Auth</span>' : ''}
        </div>
        <div class="p-3.5 space-y-2">
          <div class="font-mono text-xs text-indigo-600 bg-indigo-50/60 px-2 py-0.5 rounded inline-block">${DataManager.escape(scr.route)}</div>
          <div class="text-xs text-slate-500">Элементов на экране: <strong class="text-slate-700">${this.countElements(scr.elements)}</strong></div>
          ${dataBadges ? `<div class="pt-1 flex flex-wrap gap-1">${dataBadges}</div>` : ''}
        </div>
      `;

      card.addEventListener('mousedown', (e) => {
        e.stopPropagation();
        this.selectScreen(scr.id);
        this.draggingScreen = scr;
        this.dragOffset.x = (e.clientX - this.pan.x) / this.pan.scale - scr.x;
        this.dragOffset.y = (e.clientY - this.pan.y) / this.pan.scale - scr.y;
      });

      card.addEventListener('dblclick', (e) => {
        e.stopPropagation();
        Editor.open(scr.id);
      });

      this.screensLayer.appendChild(card);
    });

    this.renderEdges();
  },

  countElements(elements) {
    let count = 0;
    for (const el of elements) {
      count += 1 + (el.children ? this.countElements(el.children) : 0);
    }
    return count;
  },

  collectScreenDataSources(scr) {
    const ids = new Set();
    const walk = (list) => {
      for (const el of list) {
        if (el.dataSourceId) ids.add(el.dataSourceId);
        if (el.children) walk(el.children);
      }
    };
    walk(scr.elements);
    return Store.data.dataSources.filter(ds => ids.has(ds.id));
  },

  // Автоматический сбор всех переходов из логики экранов и их элементов
  extractFlows() {
    const flows = [];
    for (const scr of Store.data.screens) {
      // Действия самого экрана (например, onMount редирект)
      for (const act of (scr.actions || [])) {
        if (act.type === 'navigate' && act.targetScreenId) {
          flows.push({ from: scr.id, to: act.targetScreenId, label: `${act.trigger} (Экран)` });
        }
      }
      // Действия вложенных элементов (кнопок, форм и т. д.)
      const walk = (list) => {
        for (const el of list) {
          for (const act of (el.actions || [])) {
            if (act.type === 'navigate' && act.targetScreenId) {
              const elName = el.props.label || el.props.name || el.type;
              flows.push({
                from: scr.id,
                to: act.targetScreenId,
                label: `${act.trigger}: ${elName}`
              });
            }
          }
          if (el.children) walk(el.children);
        }
      };
      walk(scr.elements);
    }
    return flows;
  },

  renderEdges() {
    this.svg.querySelectorAll('.edge-group').forEach(el => el.remove());
    const flows = this.extractFlows();
    const pairCounters = {};
    const SVG_NS = 'http://w3.org';

    flows.forEach(flow => {
      const fromEl = this.screensLayer.querySelector(`[data-screen-id="${flow.from}"]`);
      const toEl = this.screensLayer.querySelector(`[data-screen-id="${flow.to}"]`);
      const fromScr = Store.getScreen(flow.from);
      const toScr = Store.getScreen(flow.to);
      if (!fromEl || !toEl || !fromScr || !toScr) return;

      const key = `${flow.from}->${flow.to}`;
      const idx = pairCounters[key] || 0;
      pairCounters[key] = idx + 1;
      const offset = idx * 24;

      const x1 = fromScr.x + fromEl.offsetWidth;
      const y1 = fromScr.y + fromEl.offsetHeight / 2 + offset;
      const x2 = toScr.x;
      const y2 = toScr.y + toEl.offsetHeight / 2 + offset;

      const dx = Math.max(Math.abs(x2 - x1) * 0.5, 60);
      const d = `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`;

      const g = document.createElementNS(SVG_NS, 'g');
      g.setAttribute('class', 'edge-group');

      const path = document.createElementNS(SVG_NS, 'path');
      path.setAttribute('d', d);
      path.setAttribute('fill', 'none');
      path.setAttribute('stroke', '#64748b');
      path.setAttribute('stroke-width', '2');
      path.setAttribute('marker-end', 'url(#arrow)');
      g.appendChild(path);

      const midX = (x1 + x2) / 2;
      const midY = (y1 + y2) / 2 - 8;

      const text = document.createElementNS(SVG_NS, 'text');
      text.setAttribute('x', midX);
      text.setAttribute('y', midY);
      text.setAttribute('text-anchor', 'middle');
      text.setAttribute('fill', '#334155');
      text.setAttribute('font-size', '11');
      text.setAttribute('font-family', 'sans-serif');
      text.textContent = flow.label;

      g.appendChild(text);
      this.svg.appendChild(g);
    });
  }

};
