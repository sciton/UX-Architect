// data-manager.js — Управление словарем источников данных / API

const DataManager = {
  init() {
    const modal = document.getElementById('data-modal');
    document.getElementById('btn-data-sources').addEventListener('click', () => {
      this.render();
      modal.classList.remove('hidden');
    });

    document.getElementById('btn-close-data').addEventListener('click', () => {
      modal.classList.add('hidden');
    });

    document.getElementById('btn-add-ds').addEventListener('click', () => {
      const nameInput = document.getElementById('ds-name');
      const endpointInput = document.getElementById('ds-endpoint');
      const fieldsInput = document.getElementById('ds-fields');

      const name = nameInput.value.trim();
      const endpoint = endpointInput.value.trim();
      const fields = fieldsInput.value.trim();

      if (!name) {
        alert('Укажите название источника данных');
        return;
      }

      Store.data.dataSources.push({
        id: 'ds_' + Date.now(),
        name,
        endpoint: endpoint || 'GET /api/data',
        fields: fields || 'id, title'
      });

      Store.save();
      nameInput.value = '';
      endpointInput.value = '';
      fieldsInput.value = '';
      this.render();
    });
  },

  render() {
    const list = document.getElementById('ds-list');
    list.innerHTML = '';

    if (!Store.data.dataSources.length) {
      list.innerHTML = '<div class="text-sm text-slate-400 text-center py-6">Источники данных пока не добавлены</div>';
      return;
    }

    Store.data.dataSources.forEach(ds => {
      const item = document.createElement('div');
      item.className = 'flex items-center justify-between p-3 bg-white border border-slate-200 rounded-lg';
      item.innerHTML = `
        <div>
          <div class="font-medium text-sm text-slate-800">${this.escape(ds.name)}</div>
          <div class="text-xs text-slate-500 mt-0.5 flex items-center gap-2">
            <span class="font-mono bg-amber-50 text-amber-800 px-1.5 py-0.5 rounded border border-amber-200">${this.escape(ds.endpoint)}</span>
            <span>Поля: <code class="text-slate-700">${this.escape(ds.fields)}</code></span>
          </div>
        </div>
        <button data-id="${ds.id}" class="btn-del-ds text-xs text-rose-600 hover:bg-rose-50 px-2.5 py-1.5 rounded transition">Удалить</button>
      `;

      item.querySelector('.btn-del-ds').addEventListener('click', () => {
        Store.data.dataSources = Store.data.dataSources.filter(d => d.id !== ds.id);
        Store.save();
        this.render();
      });

      list.appendChild(item);
    });
  },

  escape(str) {
    return String(str || '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  }
};
