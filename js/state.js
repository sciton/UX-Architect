// state.js — Единое хранилище данных, словарь компонентов и автосохранение

const STORAGE_KEY = 'ux_architect_project_v1';

// Семантическая палитра компонентов (ориентирована на Mantine UI)
const COMPONENT_CATALOG = [
  {
    category: 'Контейнеры',
    items: [
      { type: 'Card', label: 'Карточка / Секция', isContainer: true, defaultProps: { title: 'Блок контента' } },
      { type: 'Group', label: 'Ряд элементов (Row)', isContainer: true, defaultProps: {} },
      { type: 'Form', label: 'Форма (Form)', isContainer: true, defaultProps: { name: 'mainForm' } }
    ]
  },
  {
    category: 'Ввод данных',
    items: [
      { type: 'TextInput', label: 'Текстовое поле', isContainer: false, defaultProps: { label: 'Название поля', name: 'field_name', placeholder: 'Введите значение...', required: false } },
      { type: 'PasswordInput', label: 'Поле пароля', isContainer: false, defaultProps: { label: 'Пароль', name: 'password', placeholder: '••••••••', required: true } },
      { type: 'Select', label: 'Выпадающий список', isContainer: false, defaultProps: { label: 'Выберите вариант', name: 'select_field', options: 'Вариант 1, Вариант 2', required: false } },
      { type: 'Checkbox', label: 'Чекбокс', isContainer: false, defaultProps: { label: 'Согласен с условиями', name: 'is_agreed', required: false } }
    ]
  },
  {
    category: 'Отображение и действия',
    items: [
      { type: 'Title', label: 'Заголовок', isContainer: false, defaultProps: { text: 'Заголовок раздела', level: 'h2' } },
      { type: 'Text', label: 'Текст / Блок данных', isContainer: false, defaultProps: { text: 'Текстовое описание или привязанный список данных' } },
      { type: 'Button', label: 'Кнопка', isContainer: false, defaultProps: { label: 'Выполнить', variant: 'filled' } }
    ]
  }
];

function getComponentMeta(type) {
  for (const cat of COMPONENT_CATALOG) {
    const found = cat.items.find(i => i.type === type);
    if (found) return found;
  }
  return null;
}

// Начальный демо-проект на основе вашей схемы
const DEFAULT_PROJECT = {
  projectName: 'Корпоративный портал',
  targetUI: 'Mantine UI v7',
  dataSources: [
    { id: 'ds_purchases', name: 'Данные по закупкам', endpoint: 'GET /api/purchases', fields: 'id, title, amount, status' },
    { id: 'ds_user', name: 'Профиль пользователя', endpoint: 'GET /api/me', fields: 'id, fullName, role' }
  ],
  screens: [
    {
      id: 'scr_login',
      title: 'Главная / Вход',
      route: '/login',
      requiresAuth: false,
      x: 140,
      y: 220,
      actions: [],
      elements: [
        {
          id: 'el_form_1',
          type: 'Form',
          props: { name: 'loginForm' },
          dataSourceId: '',
          actions: [
            { id: 'act_1', trigger: 'onSubmit', type: 'navigate', targetScreenId: 'scr_cabinet', apiEndpoint: 'POST /api/auth/login' }
          ],
          children: [
            { id: 'el_t1', type: 'Title', props: { text: 'Вход в систему', level: 'h2' }, dataSourceId: '', actions: [], children: [] },
            { id: 'el_in1', type: 'TextInput', props: { label: 'Имя пользователя', name: 'username', placeholder: 'ivanov', required: true }, dataSourceId: '', actions: [], children: [] },
            { id: 'el_in2', type: 'PasswordInput', props: { label: 'Пароль', name: 'password', placeholder: '••••••', required: true }, dataSourceId: '', actions: [], children: [] },
            { id: 'el_btn1', type: 'Button', props: { label: 'Войти в кабинет', variant: 'filled' }, dataSourceId: '', actions: [], children: [] }
          ]
        }
      ]
    },
    {
      id: 'scr_cabinet',
      title: 'Личный кабинет',
      route: '/cabinet',
      requiresAuth: true,
      x: 480,
      y: 220,
      actions: [],
      elements: [
        {
          id: 'el_row_top',
          type: 'Group',
          props: {},
          dataSourceId: '',
          actions: [],
          children: [
            { id: 'el_cab_title', type: 'Title', props: { text: 'Личный кабинет', level: 'h2' }, dataSourceId: 'ds_user', actions: [], children: [] },
            {
              id: 'el_btn_logout',
              type: 'Button',
              props: { label: 'Выход', variant: 'outline' },
              dataSourceId: '',
              actions: [{ id: 'act_logout', trigger: 'onClick', type: 'navigate', targetScreenId: 'scr_login', apiEndpoint: '' }],
              children: []
            }
          ]
        },
        {
          id: 'el_card_purch',
          type: 'Card',
          props: { title: 'Данные по закупкам' },
          dataSourceId: 'ds_purchases',
          actions: [],
          children: [
            { id: 'el_txt_p', type: 'Text', props: { text: 'Список активных заявок на закупку' }, dataSourceId: 'ds_purchases', actions: [], children: [] },
            {
              id: 'el_btn_purch',
              type: 'Button',
              props: { label: 'Открыть раздел Закупки', variant: 'filled' },
              dataSourceId: '',
              actions: [{ id: 'act_to_purch', trigger: 'onClick', type: 'navigate', targetScreenId: 'scr_purchases', apiEndpoint: '' }],
              children: []
            }
          ]
        }
      ]
    },
    {
      id: 'scr_purchases',
      title: 'Закупки',
      route: '/purchases',
      requiresAuth: true,
      x: 840,
      y: 220,
      actions: [],
      elements: [
        { id: 'el_p_title', type: 'Title', props: { text: 'Реестр закупок', level: 'h2' }, dataSourceId: '', actions: [], children: [] },
        { id: 'el_p_list', type: 'Card', props: { title: 'Таблица закупок' }, dataSourceId: 'ds_purchases', actions: [], children: [] },
        {
          id: 'el_p_back',
          type: 'Button',
          props: { label: 'Назад в кабинет', variant: 'light' },
          dataSourceId: '',
          actions: [{ id: 'act_back_cab', trigger: 'onClick', type: 'navigate', targetScreenId: 'scr_cabinet', apiEndpoint: '' }],
          children: []
        }
      ]
    }
  ]
};

const Store = {
  data: null,
  selectedScreenId: null,

  init() {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      try {
        this.data = JSON.parse(saved);
      } catch {
        this.data = structuredClone(DEFAULT_PROJECT);
      }
    } else {
      this.data = structuredClone(DEFAULT_PROJECT);
    }
  },

  save() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
  },

  getScreen(id) {
    return this.data.screens.find(s => s.id === id) || null;
  },

  addScreen(x, y) {
    const id = 'scr_' + Date.now();
    const num = this.data.screens.length + 1;
    const screen = {
      id,
      title: `Экран ${num}`,
      route: `/screen-${num}`,
      requiresAuth: false,
      x: Math.round(x / 10) * 10,
      y: Math.round(y / 10) * 10,
      actions: [],
      elements: []
    };
    this.data.screens.push(screen);
    this.save();
    return screen;
  },

  deleteScreen(id) {
    this.data.screens = this.data.screens.filter(s => s.id !== id);
    if (this.selectedScreenId === id) this.selectedScreenId = null;
    this.save();
  },

  // Рекурсивный поиск элемента внутри дерева экрана
  findElement(elements, elId) {
    for (const el of elements) {
      if (el.id === elId) return el;
      if (el.children && el.children.length) {
        const found = this.findElement(el.children, elId);
        if (found) return found;
      }
    }
    return null;
  },

  // Рекурсивное удаление элемента из дерева экрана
  removeElement(elements, elId) {
    const idx = elements.findIndex(el => el.id === elId);
    if (idx !== -1) {
      elements.splice(idx, 1);
      return true;
    }
    for (const el of elements) {
      if (el.children && this.removeElement(el.children, elId)) return true;
    }
    return false;
  }
};
