import { test, expect } from '@playwright/test';

test.describe('E2E: Navigation & Language & 404', () => {
  test('naviga alla pagina Esplora con i parametri corretti', async ({ page }) => {
    await page.goto('/it/esplora');

    await expect(page).toHaveURL(/.*\/esplora/);
  });

  test('supporta il cambio lingua verso inglese', async ({ page }) => {
    await page.goto('/en');

    await expect(page).toHaveURL(/.*\/en/);

    // Contenuto inglese osservabile: badge dati reali nell'header (locales/en.js)
    await expect(page.getByText('Real Ministerial Data')).toBeVisible({ timeout: 10000 });
  });

  test('mostra la pagina 404 per route inesistenti', async ({ page }) => {
    // Le route a 1-2 segmenti (/:lang/:fuel?) sono catturare dalla mappa;
    // solo i path oltre la struttura noti cadono sulla pagina 404
    await page.goto('/it/percorso/totalmente/inesistente-xyz');

    // Verifica il contenuto reale della pagina 404 (NotFoundPage.jsx)
    await expect(page.getByText('Fuel Not Found!')).toBeVisible({ timeout: 10000 });
    await expect(page.getByText('404')).toBeVisible();
  });
});
