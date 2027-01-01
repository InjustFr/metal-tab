import { test } from '@playwright/test';
import { expectReadable, saveAsNewPlayer, transcribe } from './support/steps.ts';

for (const width of [360, 1280]) {
    test.describe(`${width} px wide`, () => {
        test.use({ viewport: { width, height: 800 } });

        test('the pages of a visitor are accessible and fit the screen', async ({ page }) => {
            await page.goto('/');
            await expectReadable(page);
            await transcribe(page);
            await expectReadable(page);
            await page.getByRole('button', { name: 'Practise' }).click();
            await expectReadable(page);
        });

        test('the pages of a player are accessible and fit the screen', async ({ page }) => {
            await saveAsNewPlayer(page);
            await expectReadable(page);
            await page.goto('/tabs');
            await page.getByRole('listitem').waitFor();
            await expectReadable(page);
        });
    });
}

test.describe('in French', () => {
    test.use({ locale: 'fr-FR', viewport: { width: 360, height: 800 } });

    test('the home page speaks French and fits a phone', async ({ page }) => {
        await page.goto('/');
        await page.getByRole('button', { name: 'Choisir un fichier audio' }).waitFor();
        await expectReadable(page);
    });
});
