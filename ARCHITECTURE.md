# Архитектура проекта

## Общая схема

Проект состоит из трёх основных частей:

1. `Nuxt 3` фронтенд с визуальным редактором сцены.
2. `Three.js` слой для рендера, импорта, экспорта и анимации 3D-объектов.
3. Отдельный `Express + Prisma` backend для авторизации и хранения проектов.

Поток данных:

`UI-компоненты` -> `Pinia stores` -> `composables/services` -> `Three.js scene`  
`UI-компоненты` -> `services/api` -> `backend API` -> `PostgreSQL`

## Структура проекта

```text
project/
├── app.vue                              # Корневой компонент Nuxt-приложения
├── nuxt.config.ts                       # Конфигурация Nuxt 3, i18n, Pinia, runtimeConfig
├── tsconfig.json                        # Конфигурация TypeScript для фронтенда
├── package.json                         # Зависимости и скрипты фронтенда
├── package-lock.json                    # Lock-файл фронтенда
├── docker-compose.yml                   # Локальная orchestration-конфигурация
├── README.md                            # Общее описание проекта
├── ARCHITECTURE.md                      # Подробная архитектура проекта
├── .eslintrc.cjs                        # Настройки ESLint
├── .prettierrc                          # Настройки Prettier
├── .gitignore                           # Исключения Git
│
├── assets/
│   └── css/
│       └── main.css                     # Глобальные стили, CSS-переменные, тема редактора
│
├── pages/
│   ├── index.vue                        # Главная страница редактора
│   └── export.vue                       # Страница viewer/export для встроенной сцены
│
├── components/
│   ├── EditorCanvas.vue                 # Холст редактора и интеграция с Three.js
│   ├── EditorSidebar.vue                # Левая панель инструментов и объектов
│   ├── EditorProperties.vue             # Правая панель свойств, света, материалов, анимаций
│   ├── EditorToolbar.vue                # Верхняя панель действий, проектных операций и auth
│   └── AnimationPanel.vue               # UI-панель настройки анимаций объектов
│
├── composables/
│   ├── useThreeScene.ts                 # Основной composable для создания и управления Three.js-сценой
│   └── useEditorHistoryShortcuts.ts     # Горячие клавиши undo/redo и история редактора
│
├── stores/
│   ├── scene.ts                         # Центральный store сцены, объектов, света, камеры, анимаций и undo/redo
│   ├── project.ts                       # Store загрузки/сохранения проектов через backend API
│   ├── auth.ts                          # Store авторизации, токена и защищённых действий
│   └── ui.ts                            # Store состояния панелей, модальных/интерактивных UI-сценариев
│
├── services/
│   ├── api/
│   │   ├── http.ts                      # Базовый HTTP-клиент, runtime API base URL, auth header, обработка ошибок
│   │   ├── authApi.ts                   # API-запросы авторизации и текущего пользователя
│   │   └── projectsApi.ts               # API-запросы CRUD для проектов и сцен
│   │
│   └── three/
│       ├── SerializationManager.ts      # Нормализация, сериализация и экспорт SceneData/.s3d-структуры
│       ├── materialHelpers.ts           # Создание, подпись и освобождение материалов Three.js
│       ├── lightHelpers.ts              # Создание и обновление ambient/directional/point lights
│       ├── AnimationManager.ts          # Runtime-логика проигрывания и обновления анимаций
│       ├── ImportManager.ts             # Импорт внешних 3D-моделей в редактор
│       └── GLTFExportManager.ts         # Экспорт сцены или объектов в GLTF/GLB
│
├── types/
│   └── scene.ts                         # Единая доменная модель сцены, объектов, света, анимаций и настроек редактора
│
├── locales/
│   └── ru.json                          # Локаль Nuxt i18n, используемая приложением
│
├── i18n/
│   └── locales/
│       ├── ru.json                      # Русская локализация интерфейса
│       └── en.json                      # Английская локализация интерфейса
│
├── server/
│   └── api/
│       └── scenes/                      # Заготовка под Nuxt server routes, сейчас фактически не используется
│
├── backend/
│   ├── package.json                     # Зависимости и скрипты backend-приложения
│   ├── package-lock.json                # Lock-файл backend
│   ├── tsconfig.json                    # TypeScript-конфигурация backend
│   ├── Dockerfile                       # Docker-образ для backend
│   │
│   ├── prisma/
│   │   └── schema.prisma                # Prisma-схема: User, Project, PostgreSQL datasource
│   │
│   ├── src/
│   │   ├── app.ts                       # Сборка Express app, middleware и роутов
│   │   ├── server.ts                    # Точка запуска backend и graceful shutdown
│   │   ├── prisma.ts                    # Экземпляр Prisma Client
│   │   │
│   │   ├── config/
│   │   │   └── env.ts                   # Чтение и валидация переменных окружения
│   │   │
│   │   ├── middleware/
│   │   │   ├── authMiddleware.ts        # Проверка JWT и извлечение пользователя
│   │   │   └── errorMiddleware.ts       # Единая обработка ошибок API
│   │   │
│   │   ├── modules/
│   │   │   ├── auth/
│   │   │   │   ├── auth.controller.ts   # Роуты register/login/me/logout
│   │   │   │   ├── auth.service.ts      # Бизнес-логика авторизации и выдачи токена
│   │   │   │   └── auth.types.ts        # DTO и типы auth-модуля
│   │   │   │
│   │   │   └── projects/
│   │   │       ├── projects.controller.ts # CRUD-роуты проектов, защищённые authMiddleware
│   │   │       ├── projects.service.ts    # Бизнес-логика сохранения и получения sceneData
│   │   │       └── projects.types.ts      # DTO и типы project-модуля
│   │   │
│   │   ├── types/
│   │   │   └── express.d.ts             # Расширение типов Express Request
│   │   │
│   │   └── utils/
│   │       ├── asyncHandler.ts          # Обёртка async route handlers
│   │       ├── httpError.ts             # Стандартизированная HTTP-ошибка
│   │       ├── jwt.ts                   # Подпись и проверка JWT
│   │       ├── password.ts              # Хеширование и проверка паролей
│   │       └── validation.ts            # Вспомогательная валидация входных данных
│   │
│   └── dist/                            # Скомпилированный JS backend
│
├── test-viewer/
│   ├── index.html                       # Тестовая страница для локальной демонстрации viewer
│   ├── viewer.html                      # Отдельный viewer для проверки экспорта
│   ├── New scene.html                   # Тестовый HTML-файл сцены
│   ├── Новая сцена321.html              # Дополнительный тестовый HTML-файл сцены
│   ├── scene.json                       # Пример сцены для тестов
│   ├── example-scene.json               # Дополнительный JSON-пример сцены
│   └── README.md                        # Инструкция по test-viewer
│
└── text*.txt                            # Текстовые тестовые/временные файлы в корне проекта
```

## Логическая архитектура

### 1. UI-слой

- `pages/index.vue` собирает основной экран редактора.
- `components/*` отвечают за панели, тулбар, canvas и настройку анимаций.
- `pages/export.vue` играет роль отдельного lightweight viewer для показа экспортированной сцены.

### 2. Слой состояния

- `stores/scene.ts` хранит доменную модель редактора: объекты, свет, камеру, анимации, настройки, историю.
- `stores/ui.ts` управляет тем, какая панель открыта и какие действия ожидают выбора объекта.
- `stores/auth.ts` хранит текущего пользователя и токен.
- `stores/project.ts` связывает сцену с серверным сохранением.

### 3. Слой 3D-логики

- `composables/useThreeScene.ts` управляет жизненным циклом `THREE.Scene`, `Camera`, `Renderer`, `OrbitControls`, `TransformControls`.
- `services/three/*` изолируют специализированную логику:
  материалы, свет, анимации, импорт моделей, экспорт GLTF, сериализацию сцены.

### 4. API-слой фронтенда

- `services/api/http.ts` даёт единый способ ходить в backend.
- `authApi.ts` и `projectsApi.ts` инкапсулируют HTTP-методы и DTO.

### 5. Backend-слой

- `backend/src/app.ts` собирает Express-приложение.
- `modules/auth` отвечает за регистрацию, логин и получение текущего пользователя.
- `modules/projects` отвечает за CRUD проектов, где `sceneData` хранится как `Json` в PostgreSQL.
- `middleware/authMiddleware.ts` защищает приватные маршруты через JWT.

## Основные связи между модулями

```text
EditorToolbar / Sidebar / Properties
            |
            v
      Pinia stores
   (scene, ui, auth, project)
      |               |
      |               v
      |         services/api/*
      |               |
      v               v
useThreeScene     Express backend
      |               |
      v               v
 services/three/*   Prisma -> PostgreSQL
```

## Что важно знать по текущему состоянию

- Основной API проекта сейчас живёт в `backend/`, а не в `server/api`.
- Локализации лежат сразу в двух местах: `locales/` и `i18n/locales/`; фактически в `nuxt.config.ts` подключён каталог `locales`.
- `backend/dist/` уже находится в репозитории как результат сборки.
- `README.md` описывает более раннюю версию структуры и уже не полностью совпадает с текущим кодом.
