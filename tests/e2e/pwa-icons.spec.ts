import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test } from '@playwright/test';

const ROOT = process.cwd();

/** Icons the manifest declares (vite.config.ts) and the ones `index.html` links. */
function declaredIcons(): { src: string; size: number }[] {
  const config = readFileSync(resolve(ROOT, 'vite.config.ts'), 'utf8');
  const manifest: { src: string; size: number }[] = [];
  for (const match of config.matchAll(
    /src:\s*'([^']+\.png)',\s*sizes:\s*'(\d+)x\d+'/g,
  )) {
    manifest.push({ src: match[1] ?? '', size: Number(match[2]) });
  }
  const html = readFileSync(resolve(ROOT, 'index.html'), 'utf8');
  const apple = /apple-touch-icon-(\d+)x\d+\.png/.exec(html);
  if (apple?.[1] !== undefined) {
    manifest.push({
      src: `apple-touch-icon-${apple[1]}x${apple[1]}.png`,
      size: Number(apple[1]),
    });
  }
  return manifest;
}

// covers API-ICON-01 (S13)
test.describe('ícones da PWA', () => {
  test('API-ICON-01: icon.svg é o logotipo simplificado desta pasta', () => {
    const published = readFileSync(resolve(ROOT, 'public/icon.svg'), 'utf8');
    const source = readFileSync(
      resolve(ROOT, 'docs/F17-layout-computador-visual/logo-simplificado.svg'),
      'utf8',
    );

    expect(published.replaceAll('\r\n', '\n').trim()).toBe(
      source.replaceAll('\r\n', '\n').trim(),
    );
  });

  test('API-ICON-01: todos os ícones existem com o tamanho declarado, mostram o logotipo e o mascarável e o da Apple têm fundo opaco', async ({
    page,
    baseURL,
  }) => {
    const icons = declaredIcons();
    expect(icons.map((icon) => icon.src)).toEqual(
      expect.arrayContaining([
        'pwa-64x64.png',
        'pwa-192x192.png',
        'pwa-512x512.png',
        'maskable-icon-512x512.png',
        'apple-touch-icon-180x180.png',
      ]),
    );
    await page.goto('/entrar');

    for (const icon of icons) {
      const response = await page.request.get(`${baseURL ?? ''}/${icon.src}`);
      expect(response.status(), icon.src).toBe(200);
      expect(response.headers()['content-type'], icon.src).toContain(
        'image/png',
      );

      const base64 = (await response.body()).toString('base64');
      const probe = await page.evaluate(async (encoded) => {
        const image = new Image();
        image.src = `data:image/png;base64,${encoded}`;
        await image.decode();
        const canvas = document.createElement('canvas');
        canvas.width = image.naturalWidth;
        canvas.height = image.naturalHeight;
        const context = canvas.getContext('2d', { willReadFrequently: true });
        if (context === null) throw new Error('no 2d context');
        context.drawImage(image, 0, 0);
        const { data } = context.getImageData(
          0,
          0,
          canvas.width,
          canvas.height,
        );
        let transparent = 0;
        let logo = 0;
        for (let i = 0; i < data.length; i += 4) {
          const [r = 0, g = 0, b = 0, a = 0] = [
            data[i],
            data[i + 1],
            data[i + 2],
            data[i + 3],
          ];
          if (a < 255) transparent += 1;
          // the cyan to green stroke and crystal of the simplified logo
          if (a > 200 && g > 190 && r < 140 && b > 100) logo += 1;
        }
        return {
          width: image.naturalWidth,
          height: image.naturalHeight,
          transparent,
          logo,
        };
      }, base64);

      expect(probe.width, `${icon.src} width`).toBe(icon.size);
      expect(probe.height, `${icon.src} height`).toBe(icon.size);
      expect(probe.logo, `${icon.src} shows the logo`).toBeGreaterThan(
        (icon.size * icon.size) / 400,
      );
      if (icon.src.startsWith('maskable') || icon.src.startsWith('apple')) {
        expect(probe.transparent, `${icon.src} is opaque`).toBe(0);
      }
    }
  });
});
