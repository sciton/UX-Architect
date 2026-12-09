// preview.js — Интерактивный запуск и тестирование UX-прототипа

const Preview = {
  init() {
    this.modal = document.getElementById('preview-modal');
    this.body = document.getElementById('preview-body');
    this.titleEl = document.getElementById('prev-screen-title');
    this.routeEl = document.getElementById('prev-screen-route');

    document.getElementById('btn-preview').addEventListener('click', () => {
      const startId = Store.selectedScreenId || (Store.data.screens[0] && Store.data.screens[0].id);
      if (!startId) {
        alert('Добавьте хотя бы один экран на доску');
        return;
      }
      this.openScreen(startId);
      this.modal.classList.remove('hidden');
    });

    document.getElementById('btn-close-preview').addEventListener('click', () => {
      this.modal.classList.add('hidden');
      this.body.innerHTML = '';
    });
  },

  openScreen(screenId) {
    const scr = Store.getScreen(screenId);
    if (!scr) return;

    this.titleEl.textContent = scr.title;
    this.routeEl.textContent = scr.route;
    this.body.innerHTML = '';

    const container = document.createElement('div');
    container.className = 'max-w-xl mx-auto bg-white p-6 rounded-xl shadow-sm border border-slate-200 space-y-4';

    if (!scr.elements.length) {
      container.innerHTML = '<div class="text-sm text-slate-400 text-center py-8">Экран пока пустой</div>';
    } else {
      this.renderElements(scr.elements, container);
    }

    this.body.appendChild(container);

    // Обработка триггеров onMount на уровне элементов
    this.triggerMountActions(scr.elements);
  },

  triggerMountActions(elements) {
    for (const el of elements) {
      for (const act of (el.actions || [])) {
        if (act.trigger === 'onMount') {
          this.executeAction(act);
        }
      }
      if (el.children) this.triggerMountActions(el.children);
    }
  },

  renderElements(elements, parentDom) {
    elements.forEach(el => {
      const p = el.props || {};
      const ds = Store.data.dataSources.find(d => d.id === el.dataSourceId);
      let nodeDom = null;

      switch (el.type) {
        case 'Card': {
          nodeDom = document.createElement('div');
          nodeDom.className = 'p-4 border border-slate-200 rounded-xl bg-slate-50/50 space-y-3';
          if (p.title) {
            const h = document.createElement('div');
            h.className = 'font-semibold text-sm text-slate-800';
            h.textContent = p.title;
            nodeDom.appendChild(h);
          }
          if (ds) nodeDom.appendChild(this.createDataStub(ds));
          this.renderElements(el.children || [], nodeDom);
          break;
        }

        case 'Group': {
          nodeDom = document.createElement('div');
          nodeDom.className = 'flex items-center justify-between gap-3 flex-wrap';
          this.renderElements(el.children || [], nodeDom);
          break;
        }

        case 'Form': {
          nodeDom = document.createElement('form');
          nodeDom.className = 'space-y-3 p-4 border border-slate-200 rounded-xl bg-white';
          this.renderElements(el.children || [], nodeDom);

          nodeDom.addEventListener('submit', (e) => {
            e.preventDefault();
            if (!nodeDom.checkValidity()) {
              nodeDom.reportValidity();
              return;
            }
            const submitActions = (el.actions || []).filter(a => a.trigger === 'onSubmit');
            submitActions.forEach(act => this.executeAction(act));
          });
          break;
        }

        case 'Title': {
          nodeDom = document.createElement('h2');
          nodeDom.className = 'text-lg font-bold text-slate-800';
          nodeDom.textContent = p.text || '';
          break;
        }

        case 'Text': {
          nodeDom = document.createElement('div');
          nodeDom.className = 'text-sm text-slate-600 space-y-2';
          nodeDom.textContent = p.text || '';
          if (ds) nodeDom.appendChild(this.createDataStub(ds));
          break;
        }

        case 'TextInput':
        case 'PasswordInput': {
          nodeDom = document.createElement('div');
          nodeDom.innerHTML = `
            <label class="block text-xs font-medium text-slate-700 mb-1">
              ${DataManager.escape(p.label)} ${p.required ? '<span class="text-rose-500">*</span>' : ''}
            </label>
            <input type="${el.type === 'PasswordInput' ? 'password' : 'text'}"
              name="${DataManager.escape(p.name)}"
              placeholder="${DataManager.escape(p.placeholder)}"
              ${p.required ? 'required' : ''}
              class="w-full text-sm border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:border-indigo-500">
          `;
          break;
        }

        case 'Select': {
          nodeDom = document.createElement('div');
          const opts = (p.options || '').split(',').map(o => o.trim()).filter(Boolean);
          nodeDom.innerHTML = `
            <label class="block text-xs font-medium text-slate-700 mb-1">${DataManager.escape(p.label)}</label>
            <select name="${DataManager.escape(p.name)}" ${p.required ? 'required' : ''} class="w-full text-sm border border-slate-300 rounded-lg px-3 py-2 bg-white">
              ${opts.map(o => `<option value="${DataManager.escape(o)}">${DataManager.escape(o)}</option>`).join('')}
            </select>
          `;
          break;
        }

        case 'Checkbox': {
          nodeDom = document.createElement('label');
          nodeDom.className = 'flex items-center gap-2 text-sm text-slate-700 cursor-pointer';
          nodeDom.innerHTML = `
            <input type="checkbox" name="${DataManager.escape(p.name)}" ${p.required ? 'required' : ''} class="rounded text-indigo-600">
            <span>${DataManager.escape(p.label)}</span>
          `;
          break;
        }

        case 'Button': {
          const isInsideForm = parentDom.tagName === 'FORM' || parentDom.closest('form');
          const hasClickActions = (el.actions || []).some(a => a.trigger === 'onClick');

          nodeDom = document.createElement('button');
          nodeDom.type = (isInsideForm && !hasClickActions) ? 'submit' : 'button';
          nodeDom.className = 'bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium px-4 py-2 rounded-lg transition cursor-pointer';
          nodeDom.textContent = p.label || 'Кнопка';

          if (hasClickActions) {
            nodeDom.addEventListener('click', () => {
              el.actions.filter(a => a.trigger === 'onClick').forEach(act => this.executeAction(act));
            });
          }
          break;
        }
      }

      if (nodeDom) parentDom.appendChild(nodeDom);
    });
  },

  createDataStub(ds) {
    const box = document.createElement('div');
    box.className = 'mt-2 p-2.5 bg-amber-50/70 border border-amber-200 rounded-lg text-xs text-amber-900';
    box.innerHTML = `
      <div class="font-semibold">🗄 Источник: ${DataManager.escape(ds.name)}</div>
      <div class="font-mono text-[11px] text-amber-700 mt-0.5">${DataManager.escape(ds.endpoint)} → [${DataManager.escape(ds.fields)}]</div>
    `;
    return box;
  },

  executeAction(act) {
    if (act.apiEndpoint) {
      this.showToast(`API запрос: ${act.apiEndpoint}`);
    }
    if (act.type === 'navigate' && act.targetScreenId) {
      this.openScreen(act.targetScreenId);
    } else if (act.type === 'open_modal') {
      this.showToast('Открытие модального окна');
    }
  },

  showToast(text) {
    const toast = document.createElement('div');
    toast.className = 'fixed bottom-5 right-5 z-50 bg-slate-900 text-white text-xs font-mono px-3.5 py-2 rounded-lg shadow-lg';
    toast.textContent = text;
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 2500);
  }
};
