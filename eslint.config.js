import js from '@eslint/js';
import pluginVue from 'eslint-plugin-vue';
import globals from 'globals';
import tseslint from 'typescript-eslint';

const staleAnswerGuard = {
    selector: "AssignmentExpression[left.property.name='value'][right.type='AwaitExpression']",
    message: 'Keep the awaited result in a constant and check it is still wanted; never assign an awaited result to .value.',
};

const membersGuard = {
    selector: ":matches(FunctionDeclaration[id.name=/^use[A-Z]/] > BlockStatement > ReturnStatement, VariableDeclarator[id.name=/^use[A-Z]/] > ArrowFunctionExpression) > ObjectExpression[properties.length>10]",
    message: 'A use* composable returns at most 10 members: split it by concern (one composable per list, per set of writes, per modal) instead of growing the object.',
};

const rawNetwork = {
    'assets/vue/infrastructure/http.ts': 'the one place requests are sent, with error wrapping and a timeout',
};

const directions = {
    presentation: { regex: '/infrastructure(/|$)', message: 'Presentation imports application/, domain/ and i18n/, never infrastructure/.' },
    application: { regex: '/presentation(/|$)', message: 'Application imports infrastructure/, domain/ and i18n/, never presentation/.' },
    infrastructure: { regex: '^\\.\\./(?!(\\.\\./)*domain/)', message: 'Infrastructure imports domain/, its own folder and packages only.' },
    domain: { regex: '^(?!\\./)', message: 'Domain imports domain/ only.' },
    i18n: { regex: '^\\.\\./(?!domain/)', message: 'i18n/ imports domain/, its own folder and packages only.' },
    domainTest: { regex: '^(?!\\./|vitest$|\\.\\./\\.\\./\\.\\./(\\.\\./)?training/fixtures/|node:)', message: 'Domain imports domain/ only, and its tests vitest, node and training/fixtures/.' },
};

const directionOf = (path) => {
    const folder = path.split('/')[2];
    if (folder === 'domain' && path.includes('.test.')) return directions.domainTest;
    return directions[folder];
};

const importGuard = (path) => ({ 'no-restricted-imports': ['error', { patterns: [directionOf(path)] }] });

const networkGlobals = ['fetch', 'XMLHttpRequest'].map((name) => ({ name, message: 'Send requests through infrastructure/http.ts, which adds error wrapping and a timeout.' }));
const storageGlobals = ['localStorage', 'sessionStorage'].map((name) => ({ name, message: 'Read and write browser storage through infrastructure/storage.ts, the one guarded place.' }));

const applicationCode = {
    files: ['assets/**/*.{ts,vue}'],
    ignores: ['assets/**/*.test.ts', 'assets/**/*Harness.ts', 'assets/vitest.setup.ts'],
};

const strictTypedRules = Object.assign({}, ...tseslint.configs.strictTypeChecked.map(({ name, rules }) => (name === 'typescript-eslint/eslint-recommended'
    ? Object.fromEntries(Object.entries(rules).filter(([, level]) => level !== 'off'))
    : rules)));

const doubleAssertion = {
    create: (context) => ({
        ':matches(TSAsExpression, TSTypeAssertion) > :matches(TSAsExpression, TSTypeAssertion)[typeAnnotation.type="TSUnknownKeyword"]': (node) => context.report({
            node,
            message: 'Never go through unknown to force a type: check the value with a guard or fix the type.',
        }),
    }),
};

const rawStorage = {
    'assets/vue/infrastructure/storage.ts': 'the one place browser storage is read and written',
    'assets/vitest.setup.ts': 'empties the storage of the fake browser the dom test files share',
};

const thenable = (type) => (type.isUnion() ? type.types.some(thenable) : type.getProperty('then') !== undefined);

const awaitedExpect = {
    meta: {
        type: 'problem',
        schema: [],
        messages: { unawaited: 'Await this before expect: a promise is truthy and equals nothing, so the assertion checks nothing.' },
    },
    create(context) {
        const services = context.sourceCode.parserServices;
        return {
            "CallExpression:matches([callee.name='expect'], [callee.object.name='expect'][callee.property.name='soft'])"(node) {
                const [actual] = node.arguments;
                const chained = node.parent.type === 'MemberExpression' ? node.parent.property.name : undefined;
                if (actual && chained !== 'resolves' && chained !== 'rejects' && thenable(services.getTypeAtLocation(actual))) {
                    context.report({ node: actual, messageId: 'unawaited' });
                }
            },
        };
    },
};

const typedTests = [
    { files: ['assets/**/*.test.ts', 'assets/**/*Harness.ts', 'assets/vitest.setup.ts'], project: './eslint.tsconfig.json' },
    { files: ['e2e/**/*.ts'], project: './e2e/tsconfig.json' },
];

const strictTyped = typedTests.flatMap(({ files, project }) => [
    ...tseslint.configs.strictTypeChecked.map((config) => ({ ...config, files })),
    {
        files,
        languageOptions: { parserOptions: { project, tsconfigRootDir: import.meta.dirname } },
        plugins: { app: { rules: { 'no-double-assertion': doubleAssertion } } },
        rules: {
            'app/no-double-assertion': 'error',
            '@typescript-eslint/no-confusing-void-expression': ['error', { ignoreArrowShorthand: true }],
            '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
        },
    },
]);

export default [
    {
        ignores: ['node_modules/**', 'vendor/**', 'public/**', 'var/**', 'e2e/playwright-report/**', 'e2e/test-results/**'],
    },
    js.configs.recommended,
    ...pluginVue.configs['flat/recommended'],
    {
        files: ['assets/**/*.{js,ts,vue}', 'webpack.config.js'],
        languageOptions: {
            ecmaVersion: 'latest',
            sourceType: 'module',
            globals: {
                ...globals.browser,
                ...globals.node,
            },
        },
        rules: {
            'no-undef': 'error',
            'no-unused-vars': ['error', { argsIgnorePattern: '^_', caughtErrorsIgnorePattern: '^_' }],
            'no-empty': 'error',
            'no-prototype-builtins': 'error',
            'no-constant-binary-expression': 'error',
            'vue/multi-word-component-names': 'off',
            'vue/no-v-html': 'error',
            'vue/no-mutating-props': 'error',
            'vue/html-indent': 'off',
            'vue/html-self-closing': 'off',
            'vue/max-attributes-per-line': 'off',
            'vue/singleline-html-element-content-newline': 'off',
            'vue/multiline-html-element-content-newline': 'off',
            'vue/first-attribute-linebreak': 'off',
            'vue/html-closing-bracket-newline': 'off',
            'vue/html-closing-bracket-spacing': 'off',
            'vue/attributes-order': 'off',
            'no-restricted-syntax': ['error', staleAnswerGuard],
            'no-restricted-globals': ['error', ...networkGlobals, ...storageGlobals],
        },
    },
    {
        files: ['assets/**/*.ts'],
        languageOptions: { parser: tseslint.parser },
        rules: {
            'no-undef': 'off',
            'no-unused-vars': 'off',
            'no-redeclare': 'off',
            '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', caughtErrorsIgnorePattern: '^_' }],
        },
    },
    {
        files: ['assets/**/*.vue'],
        languageOptions: { parserOptions: { parser: { js: tseslint.parser, ts: tseslint.parser, '<template>': 'espree' } } },
        plugins: { '@typescript-eslint': tseslint.plugin },
        rules: {
            'no-unused-vars': 'off',
            '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', caughtErrorsIgnorePattern: '^_' }],
        },
    },
    {
        files: ['assets/**/*.{ts,vue}'],
        plugins: { '@typescript-eslint': tseslint.plugin },
        rules: {
            '@typescript-eslint/no-explicit-any': 'error',
            'vue/define-props-declaration': ['error', 'type-based'],
            'vue/require-typed-ref': 'error',
        },
    },
    {
        ...applicationCode,
        languageOptions: { parserOptions: { project: './eslint.tsconfig.json', tsconfigRootDir: import.meta.dirname, extraFileExtensions: ['.vue'] } },
        plugins: { app: { rules: { 'no-double-assertion': doubleAssertion } } },
        rules: {
            ...strictTypedRules,
            'app/no-double-assertion': 'error',
            '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', caughtErrorsIgnorePattern: '^_' }],
            '@typescript-eslint/ban-ts-comment': ['error', { 'ts-expect-error': true, 'ts-ignore': true, 'ts-nocheck': true, 'ts-check': false }],
            '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
            '@typescript-eslint/no-confusing-void-expression': ['error', { ignoreArrowShorthand: true }],
            '@typescript-eslint/no-unnecessary-type-parameters': 'off',
        },
    },
    {
        files: ['assets/**/*.dom.test.{js,ts}'],
        rules: { 'vue/one-component-per-file': 'off' },
    },
    {
        files: ['assets/vue/{application,presentation/composables,infrastructure}/**/*.{js,ts}'],
        rules: { 'no-restricted-syntax': ['error', staleAnswerGuard, membersGuard] },
    },
    ...['presentation/', 'application/', 'infrastructure/', 'domain/', 'i18n/'].map((folder) => ({
        files: [`assets/vue/${folder}**/*.{js,ts,vue}`],
        rules: importGuard(`assets/vue/${folder}`),
    })),
    {
        files: ['assets/vue/domain/**/*.test.{js,ts}'],
        rules: importGuard('assets/vue/domain/x.test.ts'),
    },
    ...Object.keys(rawNetwork).map((file) => ({ files: [file], rules: { 'no-restricted-globals': ['error', ...storageGlobals] } })),
    ...Object.keys(rawStorage).map((file) => ({ files: [file], rules: { 'no-restricted-globals': ['error', ...networkGlobals] } })),
    ...strictTyped,
    {
        files: typedTests[0].files,
        rules: { '@typescript-eslint/require-await': 'off' },
    },
    {
        files: ['e2e/**/*.ts'],
        plugins: { local: { rules: { 'no-unawaited-expect': awaitedExpect } } },
        rules: {
            '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', ignoreRestSiblings: true }],
            '@typescript-eslint/no-invalid-void-type': 'off',
            'no-empty-pattern': ['error', { allowObjectPatternsAsParameters: true }],
            'local/no-unawaited-expect': 'error',
        },
    },
];
