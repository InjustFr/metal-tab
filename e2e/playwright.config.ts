import { defineConfig, devices } from '@playwright/test';

const baseURL = process.env['BASE_URL'] ?? 'http://localhost:8080';

export default defineConfig({
    testDir: './tests',
    workers: Number(process.env['E2E_LANES'] ?? 1),
    timeout: 60_000,
    reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]],
    use: {
        baseURL,
        testIdAttribute: 'data-test',
        locale: 'en-GB',
        timezoneId: 'Europe/Paris',
        permissions: ['microphone'],
        trace: process.env['CI'] ? 'retain-on-failure' : 'off',
        launchOptions: {
            args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--unsafely-treat-insecure-origin-as-secure=${baseURL}`],
        },
    },
    projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'], channel: 'chromium' } }],
});
