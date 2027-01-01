import '@fontsource-variable/archivo/wdth.css';
import { createApp } from 'vue';
import './styles/tokens.css';
import './styles/base.css';
import { provideServices } from './vue/application/services.ts';
import { i18n, speak } from './vue/i18n/index.ts';
import { languageFrom } from './vue/i18n/locale.ts';
import { createEngine } from './vue/infrastructure/engine/index.ts';
import { localLibrary } from './vue/infrastructure/localLibrary.ts';
import { readStored, writeStored } from './vue/infrastructure/storage.ts';
import TryApp from './vue/presentation/pages/TryApp.vue';

const LANGUAGE = 'language';
const chosen = readStored(LANGUAGE);
speak(languageFrom(typeof chosen === 'string' ? chosen : navigator.language));

const app = createApp(TryApp).use(i18n);
provideServices(app, {
    engine: createEngine(),
    library: localLibrary(),
    site: {
        home: '#new',
        tabs: '#tabs',
        tab: (id) => `#tab-${id}`,
        signIn: null,
        account: null,
        setLanguage: (language) => { writeStored(LANGUAGE, language); },
        visit: (address) => { location.hash = address; },
    },
});
app.mount('#app');
