import { expect, test } from '@playwright/test';
import { enterAccount, saveAsNewPlayer, transcribe } from './support/steps.ts';

test('a visitor gets a tab and practises it without signing in, and no audio leaves the page', async ({ page, baseURL }) => {
    const sent: string[] = [];
    page.on('request', (request) => {
        if (request.method() !== 'GET' || !/^(blob|data):/.test(request.url()) && !request.url().startsWith(baseURL ?? '')) sent.push(`${request.method()} ${request.url()}`);
    });

    await transcribe(page);
    await page.getByRole('button', { name: 'Practise' }).click();
    await page.getByRole('button', { name: 'Play along' }).click();

    await expect(page.getByText(/% right$|^Nothing could be judged/)).toBeVisible({ timeout: 30_000 });
    expect(sent).toEqual([]);
});

test('a tab made before signing in is saved after it, and listed', async ({ page }) => {
    await saveAsNewPlayer(page);

    await page.getByRole('link', { name: 'My tabs' }).click();

    await expect(page.getByRole('listitem')).toHaveCount(1);
    await expect(page.getByRole('link', { name: 'riff' })).toBeVisible();
});

test('a correction and a new name are kept', async ({ page }) => {
    await saveAsNewPlayer(page);
    const staff = page.locator('.desk__staff');
    const notes = await staff.getAttribute('aria-label') ?? '';

    await staff.focus();
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Delete');
    const renamed = page.waitForResponse((response) => response.url().endsWith('/name'));
    await page.getByRole('textbox', { name: 'Name of the tab' }).fill('Warm-up');
    await renamed;
    await page.reload();

    await expect(page.getByRole('textbox', { name: 'Name of the tab' })).toHaveValue('Warm-up');
    await expect(staff).toHaveAttribute('aria-label', /^Tab, \d+ notes/);
    await expect(staff).not.toHaveAttribute('aria-label', notes);
});

test('a take on a saved tab is listed with the past takes', async ({ page }) => {
    await saveAsNewPlayer(page);
    await page.getByRole('button', { name: 'Practise' }).click();
    await page.getByRole('button', { name: 'Play along' }).click();
    await expect(page.getByRole('heading', { name: 'Past takes' })).toBeVisible({ timeout: 30_000 });

    await page.reload();
    await page.getByRole('button', { name: 'Practise' }).click();

    await expect(page.locator('.takes__item')).toHaveCount(1);
});

test('a deleted tab is gone from the list', async ({ page }) => {
    await saveAsNewPlayer(page);
    await page.getByRole('link', { name: 'My tabs' }).click();

    await page.getByRole('button', { name: 'Delete riff' }).click();
    await page.getByRole('button', { name: 'Delete the tab' }).click();

    await expect(page.getByText('You have no tabs yet.')).toBeVisible();
});

test('a player cannot open the tab of another one', async ({ page, browser }) => {
    await saveAsNewPlayer(page);
    const address = page.url();
    const context = await browser.newContext();
    const other = await context.newPage();

    await other.goto(address);
    await enterAccount(other);

    await expect(other.getByRole('alert')).toContainText('This tab could not be opened');
    await context.close();
});

test('signing out asks for the account again', async ({ page }) => {
    await saveAsNewPlayer(page);

    await page.getByRole('button', { name: /^Sign out/ }).click();
    await page.waitForLoadState();
    await page.goto('/tabs');

    await expect(page.locator('input[name="username"]')).toBeVisible();
});

test('a failed sign-in explains itself and offers another try', async ({ page }) => {
    await page.goto('/login/check?state=forged&code=forged');

    await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
    await page.getByRole('button', { name: 'Sign in again' }).click();

    await expect(page.locator('input[name="username"]')).toBeVisible();
});
