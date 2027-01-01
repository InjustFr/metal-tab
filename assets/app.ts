import '@fontsource-variable/archivo/wdth.css';
import { registerVueControllerComponents } from '@symfony/ux-vue';
import './styles/tokens.css';
import './styles/base.css';
import './stimulus_bootstrap.ts';
import { provideServices } from './vue/application/services.ts';
import { i18n } from './vue/i18n/index.ts';
import { createEngine } from './vue/infrastructure/engine/index.ts';
import { httpLibrary } from './vue/infrastructure/httpLibrary.ts';
import { readSession, webSite } from './vue/application/webSite.ts';

registerVueControllerComponents(import.meta.webpackContext('./vue/presentation/pages', { recursive: true, regExp: /\/(?!TryApp)\w+\.vue$/, mode: 'lazy' }));

const services = { engine: createEngine(), library: httpLibrary(), site: webSite(readSession()) };

document.addEventListener('vue:before-mount', ({ detail: { app } }) => {
    app.use(i18n);
    provideServices(app, services);
});
