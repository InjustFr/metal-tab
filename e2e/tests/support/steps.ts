import { randomUUID } from 'node:crypto';
import AxeBuilder from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';
import { riff } from './riff.ts';

export async function transcribe(page: Page): Promise<void> {
    await page.goto('/');
    await page.locator('input[type=file]').setInputFiles({ name: 'riff.wav', mimeType: 'audio/wav', buffer: riff() });
    await page.getByRole('button', { name: 'Yes, open the tab' }).click();
    await expect(page.getByRole('textbox', { name: 'Name of the tab' })).toHaveValue('riff');
}

export async function enterAccount(page: Page): Promise<void> {
    const account = `fern-${randomUUID()}`;
    await page.locator('input[name="username"]').fill(account);
    await page.locator('textarea[name="claims"]').fill(JSON.stringify({ email: `${account}@metal-tab.test`, name: account }));
    await page.getByRole('button', { name: 'Sign-in' }).click();
}

export async function saveAsNewPlayer(page: Page): Promise<void> {
    await transcribe(page);
    await page.getByRole('button', { name: 'Sign in to save' }).click();
    await enterAccount(page);
    await expect(page).toHaveURL(/\/tabs\/\w+$/);
    await expect(page.getByRole('textbox', { name: 'Name of the tab' })).toHaveValue('riff');
}

export async function expectReadable(page: Page): Promise<void> {
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.map(({ id, nodes }) => `${id}: ${nodes.map(({ target }) => target.join(' ')).join(', ')}`)).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
}
