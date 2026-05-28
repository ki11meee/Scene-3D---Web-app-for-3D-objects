// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: '2024-01-01',
  devtools: { enabled: true },

  modules: ['@pinia/nuxt', '@nuxtjs/i18n'],

  css: ['~/assets/css/main.css'],

  runtimeConfig: {
    public: {
      apiBaseUrl: process.env.NUXT_PUBLIC_API_BASE_URL || 'local',
    },
  },

  i18n: {
    locales: [
      {
        code: 'ru',
        name: 'RU',
        file: 'ru.json',
      },
      {
        code: 'en',
        name: 'EN',
        file: 'en.json',
      },
    ],
    langDir: 'locales',
    defaultLocale: 'ru',
  },

  typescript: {
    typeCheck: false, // Disabled to keep local development builds fast.
    strict: true,
  },

  vite: {
    css: {
      modules: {
        localsConvention: 'camelCaseOnly',
      },
    },
    optimizeDeps: {
      include: [
        'three',
        'three/examples/jsm/controls/OrbitControls.js',
        'three/examples/jsm/controls/TransformControls.js',
      ],
    },
    ssr: {
      noExternal: ['three'],
    },
  },

  ssr: true,

  app: {
    head: {
      title: '3D Scene Constructor',
      meta: [
        { charset: 'utf-8' },
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      ],
    },
  },
})
