// app.js — Точка входа, управление проектом и экспорт чистого UX-JSON для ИИ

document.addEventListener('DOMContentLoaded', () => {
  Store.init();
  DataManager.init();
  Board.init();
  Editor.init();
  Preview.init();

  // Добавить экран в центр текущей области видимости
  document.getElementById('btn-add-screen').addEventListener('click', () => {
    const x = (window.innerWidth / 2 - Board.pan.x) / Board.pan.scale - 120;
    const y = (window.innerHeight / 2 - Board.pan.y) / Board.pan.scale - 60;
    const scr = Store.addScreen(x, y);
    Board.selectScreen(scr.id);
    Board.render();
  });

  // Открыть редактор выбранного экрана
  document.getElementById('btn-open-editor').addEventListener('click', () => {
    if (Store.selectedScreenId) {
      Editor.open(Store.selectedScreenId);
    }
  });

  // Удалить выбранный экран
  document.getElementById('btn-del-screen').addEventListener('click', () => {
    if (!Store.selectedScreenId) return;
    if (confirm('Удалить выбранный экран и его структуру?')) {
      Store.deleteScreen(Store.selectedScreenId);
      Board.selectScreen(null);
      Board.render();
    }
  });

  // Сохранить рабочий файл проекта (со всеми координатами доски)
  document.getElementById('btn-save-project').addEventListener('click', () => {
    downloadJSON(Store.data, 'ux-project-backup.json');
  });

  // Загрузить рабочий файл проекта
  const fileInput = document.getElementById('file-input');
  document.getElementById('btn-load-project').addEventListener('click', () => {
    fileInput.click();
  });

  fileInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const parsed = JSON.parse(ev.target.result);
        if (!parsed.screens || !Array.isArray(parsed.screens)) {
          throw new Error('Invalid structure');
        }
        Store.data = parsed;
        Store.selectedScreenId = null;
        Store.save();
        Board.selectScreen(null);
        Board.render();
      } catch {
        alert('Ошибка чтения файла проекта');
      }
    };
    reader.readAsText(file);
    fileInput.value = '';
  });

  // Экспорт чистого семантического JSON-контракта для ИИ (Mantine UI)
  document.getElementById('btn-export-ai').addEventListener('click', () => {
    const cleanContract = buildCleanAIContract(Store.data);
    downloadJSON(cleanContract, 'ux-spec-for-ai.json');
  });
});

// Очистка дерева элементов от пустых полей для экономии токенов и четкости структуры
function sanitizeElements(elements) {
  return elements.map(el => {
    const clean = {
      id: el.id,
      component: el.type,
      props: { ...el.props }
    };

    if (el.dataSourceId) {
      const ds = Store.data.dataSources.find(d => d.id === el.dataSourceId);
      if (ds) {
        clean.boundData = {
          id: ds.id,
          name: ds.name,
          endpoint: ds.endpoint,
          fields: ds.fields.split(',').map(f => f.trim()).filter(Boolean)
        };
      }
    }

    if (el.actions && el.actions.length > 0) {
      clean.actions = el.actions.map(act => {
        const targetScr = act.targetScreenId ? Store.getScreen(act.targetScreenId) : null;
        const cleanAct = {
          trigger: act.trigger,
          action: act.type
        };
        if (act.apiEndpoint) cleanAct.apiEndpoint = act.apiEndpoint;
        if (targetScr) {
          cleanAct.navigateTo = {
            screenId: targetScr.id,
            route: targetScr.route,
            title: targetScr.title
          };
        }
        return cleanAct;
      });
    }

    if (el.children && el.children.length > 0) {
      clean.children = sanitizeElements(el.children);
    }

    return clean;
  });
}

// Сборка итогового JSON-контракта для генерации фронтенда
function buildCleanAIContract(project) {
  const flows = [];

  const screens = project.screens.map(scr => {
    // Собираем карту переходов для раздела flows
    const collectFlows = (list) => {
      for (const el of list) {
        for (const act of (el.actions || [])) {
          if (act.type === 'navigate' && act.targetScreenId) {
            const target = Store.getScreen(act.targetScreenId);
            if (target) {
              flows.push({
                fromRoute: scr.route,
                toRoute: target.route,
                trigger: act.trigger,
                sourceComponent: el.type,
                sourceName: el.props.name || el.props.label || el.id,
                apiBeforeNavigate: act.apiEndpoint || null
              });
            }
          }
        }
        if (el.children) collectFlows(el.children);
      }
    };
    collectFlows(scr.elements);

    return {
      id: scr.id,
      title: scr.title,
      route: scr.route,
      requiresAuth: !!scr.requiresAuth,
      layout: sanitizeElements(scr.elements)
    };
  });

  return {
    meta: {
      projectName: project.projectName,
      targetUIKit: project.targetUI || 'Mantine UI v7',
      generatedAt: new Date().toISOString()
    },
    dataSources: project.dataSources.map(ds => ({
      id: ds.id,
      name: ds.name,
      endpoint: ds.endpoint,
      fields: ds.fields.split(',').map(f => f.trim()).filter(Boolean)
    })),
    screens,
    navigationFlows: flows
  };
}

function downloadJSON(obj, filename) {
  const blob = new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  URL.revokeObjectURL(a.href);
}
