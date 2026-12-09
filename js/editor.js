// editor.js — Трехколоночный редактор экрана (полностью автономный Drag & Drop)

const Editor = {
  currentScreen: null,
  selectedElementId: null,
  dragPayload: null, // { kind: 'new', type } или { kind: 'move', id }

  init() {
    this.view = document.getElementById('editor-view');
    this.paletteEl = document.getElementById('palette-container');
    this.canvasEl = document.getElementById('screen-canvas');
    this.inspectorEmpty = document.getElementById('inspector-empty');
    this.inspectorPanel = document.getElementById('inspector-panel');

    this.titleInput = document.getElementById('ed-screen-title');
    this.routeInput = document.getElementById('ed-screen-route');
    this.authInput = document.getElementById('ed-screen-auth');

    this.bindHeaderEvents();
    this.renderPalette();
  },

  bindHeaderEvents() {
    document.getElementById('btn-editor-back').addEventListener('click', () => this.close());

    this.titleInput.addEventListener('input', () => {
      if (!this.currentScreen) return;
      this.currentScreen.title = this.titleInput.value;
      Store.save();
    });

    this.routeInput.addEventListener('input', () => {
      if (!this.currentScreen) return;
      this.currentScreen.route = this.routeInput.value;
      document.getElementById('ed-canvas-route').textContent = this.currentScreen.route;
      Store.save();
    });

    this.authInput.addEventListener('change', () => {
      if (!this.currentScreen) return;
      this.currentScreen.requiresAuth = this.authInput.checked;
      Store.save();
    });
  },

  open(screenId) {
    this.currentScreen = Store.getScreen(screenId);
    if (!this.currentScreen) return;

    this.selectedElementId = null;
    this.titleInput.value = this.currentScreen.title;
    this.routeInput.value = this.currentScreen.route;
    this.authInput.checked = !!this.currentScreen.requiresAuth;
    document.getElementById('ed-canvas-route').textContent = this.currentScreen.route;

    this.view.classList.remove('hidden');
    this.renderCanvas();
    this.renderInspector();
  },

  close() {
    this.view.classList.add('hidden');
    this.currentScreen = null;
    this.selectedElementId = null;
    Board.render();
  },

  renderPalette() {
    this.paletteEl.innerHTML = '';

    COMPONENT_CATALOG.forEach(cat => {
      const groupDiv = document.createElement('div');
      groupDiv.innerHTML = `<div class="text-[11px] font-semibold text-slate-400 mb-1.5">${cat.category}</div>`;

      const listDiv = document.createElement('div');
      listDiv.className = 'space-y-1.5';

      cat.items.forEach(item => {
        const btn = document.createElement('div');
        btn.draggable = true;
        btn.className = 'flex items-center justify-between px-3 py-2 bg-slate-50 hover:bg-indigo-50 border border-slate-200 rounded-lg cursor-grab text-xs font-medium text-slate-700';
        btn.innerHTML = `
          <span>${item.label}</span>
          <span class="font-mono text-[10px] text-slate-400">${item.type}</span>
        `;

        btn.addEventListener('dragstart', (e) => {
          this.dragPayload = { kind: 'new', type: item.type };
          e.dataTransfer.effectAllowed = 'copy';
        });

        btn.addEventListener('click', () => {
          if (!this.currentScreen) return;
          const newEl = this.createElementNode(item.type);
          this.currentScreen.elements.push(newEl);
          this.selectedElementId = newEl.id;
          Store.save();
          this.renderCanvas();
          this.renderInspector();
        });

        listDiv.appendChild(btn);
      });

      groupDiv.appendChild(listDiv);
      this.paletteEl.appendChild(groupDiv);
    });
  },

  createElementNode(type) {
    const meta = getComponentMeta(type);
    return {
      id: 'el_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
      type,
      props: structuredClone(meta ? meta.defaultProps : {}),
      dataSourceId: '',
      actions: [],
      children: []
    };
  },

  renderCanvas() {
    this.canvasEl.innerHTML = '';
    this.setupDropZone(this.canvasEl, null);
    this.renderElementList(this.currentScreen.elements, this.canvasEl);
  },

  setupDropZone(domContainer, parentContainerId) {
    domContainer.addEventListener('dragover', (e) => {
      e.preventDefault();
      e.stopPropagation();
      domContainer.classList.add('drop-over');
    });

    domContainer.addEventListener('dragleave', (e) => {
      e.stopPropagation();
      domContainer.classList.remove('drop-over');
    });

    domContainer.addEventListener('drop', (e) => {
      e.preventDefault();
      e.stopPropagation();
      domContainer.classList.remove('drop-over');
      if (!this.dragPayload || !this.currentScreen) return;

      const targetArray = parentContainerId
        ? (Store.findElement(this.currentScreen.elements, parentContainerId)?.children || this.currentScreen.elements)
        : this.currentScreen.elements;

      if (this.dragPayload.kind === 'new') {
        const newNode = this.createElementNode(this.dragPayload.type);
        targetArray.push(newNode);
        this.selectedElementId = newNode.id;
      } else if (this.dragPayload.kind === 'move') {
        const movingId = this.dragPayload.id;
        if (movingId === parentContainerId) return; // Нельзя вложить блок сам в себя
        const node = Store.findElement(this.currentScreen.elements, movingId);
        if (node) {
          // Защита от вложения родителя в своего потомка
          if (parentContainerId && Store.findElement(node.children || [], parentContainerId)) return;
          Store.removeElement(this.currentScreen.elements, movingId);
          targetArray.push(node);
          this.selectedElementId = node.id;
        }
      }

      this.dragPayload = null;
      Store.save();
      this.renderCanvas();
      this.renderInspector();
    });
  },

  renderElementList(elements, containerEl) {
    elements.forEach((el, index) => {
      const meta = getComponentMeta(el.type);
      const isSelected = this.selectedElementId === el.id;

      const wrapper = document.createElement('div');
      wrapper.draggable = true;
      wrapper.className = `rounded-lg border p-3 relative group ${
        isSelected ? 'border-indigo-600 bg-indigo-50/30 ring-2' : 'border-slate-200 bg-white'
      }`;

      wrapper.addEventListener('dragstart', (e) => {
        e.stopPropagation();
        this.dragPayload = { kind: 'move', id: el.id };
        e.dataTransfer.effectAllowed = 'move';
      });

      const ds = Store.data.dataSources.find(d => d.id === el.dataSourceId);
      const dsBadge = ds ? `<span class="text-[10px] bg-amber-100 text-amber-800 px-1.5 py-0.5 rounded font-medium">🗄 ${DataManager.escape(ds.name)}</span>` : '';
      const actBadge = (el.actions && el.actions.length) ? `<span class="text-[10px] bg-emerald-100 text-emerald-800 px-1.5 py-0.5 rounded font-medium">⚡ Логика (${el.actions.length})</span>` : '';

      wrapper.innerHTML = `
        <div class="flex items-center justify-between gap-2 mb-1.5">
          <div class="flex items-center gap-1.5 flex-wrap">
            <span class="cursor-grab text-slate-400 px-1">⠿</span>
            <span class="font-mono text-[11px] font-semibold text-indigo-600 bg-indigo-50 px-1.5 py-0.5 rounded">${el.type}</span>
            ${el.props.name ? `<span class="font-mono text-[11px] text-slate-500">name="${DataManager.escape(el.props.name)}"</span>` : ''}
            ${dsBadge}
            ${actBadge}
          </div>
          <div class="flex items-center gap-1">
            <button class="btn-up text-xs text-slate-500 hover:bg-slate-100 px-1.5 py-0.5 rounded" title="Вверх">↑</button>
            <button class="btn-down text-xs text-slate-500 hover:bg-slate-100 px-1.5 py-0.5 rounded" title="Вниз">↓</button>
            <button class="btn-del-el text-xs text-rose-500 hover:bg-rose-50 px-1.5 py-0.5 rounded" title="Удалить">✕</button>
          </div>
        </div>
        <div class="pl-5">${this.buildWireframePreview(el)}</div>
      `;

      wrapper.addEventListener('click', (e) => {
        e.stopPropagation();
        this.selectedElementId = el.id;
        this.renderCanvas();
        this.renderInspector();
      });

      // Кнопки сортировки вверх/вниз внутри текущего списка
      wrapper.querySelector('.btn-up').addEventListener('click', (e) => {
        e.stopPropagation();
        if (index > 0) {
          [elements[index - 1], elements[index]] = [elements[index], elements[index - 1]];
          Store.save();
          this.renderCanvas();
        }
      });

      wrapper.querySelector('.btn-down').addEventListener('click', (e) => {
        e.stopPropagation();
        if (index < elements.length - 1) {
          [elements[index + 1], elements[index]] = [elements[index], elements[index + 1]];
          Store.save();
          this.renderCanvas();
        }
      });

      wrapper.querySelector('.btn-del-el').addEventListener('click', (e) => {
        e.stopPropagation();
        Store.removeElement(this.currentScreen.elements, el.id);
        if (this.selectedElementId === el.id) this.selectedElementId = null;
        Store.save();
        this.renderCanvas();
        this.renderInspector();
      });

      if (meta && meta.isContainer) {
        if (!el.children) el.children = [];
        const dropZone = document.createElement('div');
        dropZone.className = `mt-2 ml-5 p-2.5 min-h-[56px] rounded-lg border border-dashed border-slate-300 bg-slate-50/70 ${
          el.type === 'Group' ? 'flex gap-2 flex-wrap items-start' : 'space-y-2'
        }`;
        this.setupDropZone(dropZone, el.id);
        this.renderElementList(el.children, dropZone);
        wrapper.appendChild(dropZone);
      }

      containerEl.appendChild(wrapper);
    });
  },

    buildWireframePreview(el) {
    const p = el.props || {};
    const esc = DataManager.escape;
    switch (el.type) {
      case 'Title':
        return `<div class="font-bold text-slate-800 text-base">${esc(p.text || 'Заголовок')}</div>`;
      case 'Text':
        return `<div class="text-xs text-slate-600">${esc(p.text || 'Текст')}</div>`;
      case 'TextInput':
      case 'PasswordInput':
        return `
          <div class="text-xs font-medium text-slate-700 mb-1">${esc(p.label)} ${p.required ? '<span class="text-rose-500">*</span>' : ''}</div>
          <div class="h-8 bg-slate-50 border border-slate-300 rounded px-2.5 flex items-center text-xs text-slate-400">${esc(p.placeholder || '')}</div>
        `;
      case 'Select':
        return `
          <div class="text-xs font-medium text-slate-700 mb-1">${esc(p.label)} ${p.required ? '<span class="text-rose-500">*</span>' : ''}</div>
          <div class="h-8 bg-slate-50 border border-slate-300 rounded px-2.5 flex items-center justify-between text-xs text-slate-500">
            <span>${esc((p.options || '').split(',')[0] || 'Выбор...')}</span><span>▼</span>
          </div>
        `;
      case 'Checkbox':
        return `<div class="flex items-center gap-2 text-xs text-slate-700"><span class="w-4 h-4 border border-slate-400 rounded inline-block bg-white"></span>${esc(p.label)}</div>`;
      case 'Button':
        return `<span class="inline-block px-3 py-1.5 rounded text-xs font-medium bg-indigo-600 text-white">${esc(p.label || 'Кнопка')}</span>`;
      case 'Card':
        return `<div class="text-xs font-semibold text-slate-600">${esc(p.title || 'Карточка')}</div>`;
      default:
        return '';
    }
  },

  // ================= ПРАВАЯ ПАНЕЛЬ: ИНСПЕКТОР СВОЙСТВ И ДЕЙСТВИЙ =================
  renderInspector() {
    if (!this.selectedElementId) {
      this.inspectorEmpty.classList.remove('hidden');
      this.inspectorPanel.classList.add('hidden');
      return;
    }

    const el = Store.findElement(this.currentScreen.elements, this.selectedElementId);
    if (!el) return;

    this.inspectorEmpty.classList.add('hidden');
    this.inspectorPanel.classList.remove('hidden');
    this.inspectorPanel.innerHTML = '';

    // 1. Заголовок инспектора
    const header = document.createElement('div');
    header.className = 'pb-3 border-b border-slate-200 flex justify-between items-center';
    header.innerHTML = `
      <div>
        <div class="text-xs text-slate-400">Компонент</div>
        <div class="font-bold text-sm text-indigo-600 font-mono">${el.type}</div>
      </div>
      <span class="text-[10px] font-mono text-slate-400">${el.id}</span>
    `;
    this.inspectorPanel.appendChild(header);

    // 2. Свойства компонента (Props)
    const propsSection = document.createElement('div');
    propsSection.className = 'space-y-2.5';
    propsSection.innerHTML = '<div class="text-xs font-bold uppercase tracking-wider text-slate-400">Свойства (Mantine Props)</div>';

    const propLabels = {
      title: 'Заголовок блока',
      text: 'Текст содержимого',
      label: 'Подпись (label)',
      name: 'Имя переменной (name)',
      placeholder: 'Подсказка (placeholder)',
      options: 'Варианты (через запятую)',
      required: 'Обязательное поле (required)'
    };

    Object.keys(el.props).forEach(key => {
      const val = el.props[key];
      const fieldDiv = document.createElement('div');

      if (typeof val === 'boolean') {
        fieldDiv.innerHTML = `
          <label class="flex items-center gap-2 text-xs text-slate-700 cursor-pointer pt-1">
            <input type="checkbox" ${val ? 'checked' : ''} class="rounded text-indigo-600">
            <span>${propLabels[key] || key}</span>
          </label>
        `;
        fieldDiv.querySelector('input').addEventListener('change', (e) => {
          el.props[key] = e.target.checked;
          Store.save();
          this.renderCanvas();
        });
      } else {
        fieldDiv.innerHTML = `
          <label class="block text-xs text-slate-600 mb-1">${propLabels[key] || key}</label>
          <input type="text" value="${DataManager.escape(val)}" class="w-full text-xs border border-slate-300 rounded px-2.5 py-1.5 focus:outline-none focus:border-indigo-500">
        `;
        fieldDiv.querySelector('input').addEventListener('input', (e) => {
          el.props[key] = e.target.value;
          Store.save();
          this.renderCanvas();
        });
      }
      propsSection.appendChild(fieldDiv);
    });
    this.inspectorPanel.appendChild(propsSection);

    // 3. Связать с источником данных
    const dataSection = document.createElement('div');
    dataSection.className = 'pt-3 border-t border-slate-200 space-y-2';
    const dsOptions = Store.data.dataSources.map(ds =>
      `<option value="${ds.id}" ${el.dataSourceId === ds.id ? 'selected' : ''}>${DataManager.escape(ds.name)} (${DataManager.escape(ds.endpoint)})</option>`
    ).join('');

    dataSection.innerHTML = `
      <div class="text-xs font-bold uppercase tracking-wider text-slate-400">Связать с данными</div>
      <select id="insp-ds-select" class="w-full text-xs border border-slate-300 rounded px-2.5 py-1.5 bg-white">
        <option value="">— Не привязано —</option>
        ${dsOptions}
      </select>
    `;
    dataSection.querySelector('select').addEventListener('change', (e) => {
      el.dataSourceId = e.target.value;
      Store.save();
      this.renderCanvas();
    });
    this.inspectorPanel.appendChild(dataSection);

    // 4. Действия и логика (Triggers & Actions)
    const actionsSection = document.createElement('div');
    actionsSection.className = 'pt-3 border-t border-slate-200 space-y-2.5';
    actionsSection.innerHTML = `
      <div class="flex items-center justify-between">
        <span class="text-xs font-bold uppercase tracking-wider text-slate-400">Действия / Логика</span>
        <button id="btn-add-action" class="text-xs bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-medium px-2 py-1 rounded transition">+ Добавить</button>
      </div>
      <div id="actions-list" class="space-y-2"></div>
    `;

    const actionsList = actionsSection.querySelector('#actions-list');
    (el.actions || []).forEach((act, index) => {
      const actCard = document.createElement('div');
      actCard.className = 'p-2.5 bg-slate-50 border border-slate-200 rounded-lg space-y-2 text-xs';

      const screenOptions = Store.data.screens.map(s =>
        `<option value="${s.id}" ${act.targetScreenId === s.id ? 'selected' : ''}>${DataManager.escape(s.title)} (${DataManager.escape(s.route)})</option>`
      ).join('');

      actCard.innerHTML = `
        <div class="flex justify-between items-center">
          <span class="font-semibold text-slate-600">Сценарий #${index + 1}</span>
          <button class="btn-del-act text-rose-500 hover:text-rose-700">Удалить</button>
        </div>
        <div>
          <label class="block text-[11px] text-slate-500 mb-0.5">Триггер</label>
          <select class="act-trigger w-full border border-slate-300 rounded px-2 py-1 bg-white">
            <option value="onClick" ${act.trigger === 'onClick' ? 'selected' : ''}>При клике (onClick)</option>
            <option value="onSubmit" ${act.trigger === 'onSubmit' ? 'selected' : ''}>При отправке формы (onSubmit)</option>
            <option value="onMount" ${act.trigger === 'onMount' ? 'selected' : ''}>При загрузке экрана (onMount)</option>
          </select>
        </div>
        <div>
          <label class="block text-[11px] text-slate-500 mb-0.5">Действие</label>
          <select class="act-type w-full border border-slate-300 rounded px-2 py-1 bg-white">
            <option value="navigate" ${act.type === 'navigate' ? 'selected' : ''}>Перейти на экран</option>
            <option value="api_call" ${act.type === 'api_call' ? 'selected' : ''}>Выполнить API-запрос</option>
            <option value="open_modal" ${act.type === 'open_modal' ? 'selected' : ''}>Открыть модальное окно</option>
          </select>
        </div>
        <div class="${act.type === 'navigate' ? '' : 'hidden'} act-target-wrap">
          <label class="block text-[11px] text-slate-500 mb-0.5">Целевой экран</label>
          <select class="act-target w-full border border-slate-300 rounded px-2 py-1 bg-white">
            <option value="">— Выберите экран —</option>
            ${screenOptions}
          </select>
        </div>
        <div>
          <label class="block text-[11px] text-slate-500 mb-0.5">API-запрос перед переходом (опц.)</label>
          <input type="text" placeholder="POST /api/..." value="${DataManager.escape(act.apiEndpoint || '')}" class="act-api w-full font-mono border border-slate-300 rounded px-2 py-1 bg-white">
        </div>
      `;

      actCard.querySelector('.btn-del-act').addEventListener('click', () => {
        el.actions.splice(index, 1);
        Store.save();
        this.renderCanvas();
        this.renderInspector();
      });

      actCard.querySelector('.act-trigger').addEventListener('change', (e) => {
        act.trigger = e.target.value;
        Store.save();
      });

      actCard.querySelector('.act-type').addEventListener('change', (e) => {
        act.type = e.target.value;
        Store.save();
        this.renderInspector();
      });

      actCard.querySelector('.act-target').addEventListener('change', (e) => {
        act.targetScreenId = e.target.value;
        Store.save();
      });

      actCard.querySelector('.act-api').addEventListener('input', (e) => {
        act.apiEndpoint = e.target.value;
        Store.save();
      });

      actionsList.appendChild(actCard);
    });

    actionsSection.querySelector('#btn-add-action').addEventListener('click', () => {
      if (!el.actions) el.actions = [];
      const defaultTrigger = el.type === 'Form' ? 'onSubmit' : 'onClick';
      el.actions.push({
        id: 'act_' + Date.now(),
        trigger: defaultTrigger,
        type: 'navigate',
        targetScreenId: '',
        apiEndpoint: ''
      });
      Store.save();
      this.renderCanvas();
      this.renderInspector();
    });

    this.inspectorPanel.appendChild(actionsSection);
  }
};
