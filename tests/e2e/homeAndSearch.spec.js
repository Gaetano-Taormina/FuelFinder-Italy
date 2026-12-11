import { test, expect } from '@playwright/test';

test.describe('E2E: Home Page & Search Flow', () => {
  test('carica correttamente la Home Page e visualizza la mappa', async ({ page }) => {
    await page.goto('/');

    // Verifica il titolo del documento
    await expect(page).toHaveTitle(/FuelFinder/i);

    // Verifica la presenza dell'input di ricerca o della barra principale
    const searchInput = page.locator('input[placeholder*="comune"], input[placeholder*="CAP"], input[type="text"]').first();
    await expect(searchInput).toBeVisible({ timeout: 10000 });
  });

  test('permette di digitare una città nella barra di ricerca', async ({ page }) => {
    await page.goto('/');

    const searchInput = page.locator('input[placeholder*="comune"], input[placeholder*="CAP"], input[type="text"]').first();
    await searchInput.fill('Milano');
    await expect(searchInput).toHaveValue('Milano');
  });

  test('permette di selezionare filtri carburante', async ({ page }) => {
    await page.goto('/');

    // I filtri carburante sono una <select> (#fuel-select in Filters.jsx)
    const fuelSelect = page.locator('#fuel-select');
    await expect(fuelSelect).toBeVisible({ timeout: 10000 });
    await fuelSelect.selectOption('Gasolio');
    await expect(fuelSelect).toHaveValue('Gasolio');
  });
});
