import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const cssRaw = fs.readFileSync(path.join(__dirname, 'css', 'style.css'), 'utf8');
const bgmJs = fs.readFileSync(path.join(__dirname, 'dist', 'bgm-data.js'), 'utf8');

const safeScript = (code) => code.replace(/<\/script/gi, '<\\/script');

function buildStandalone(htmlName, bundleRel, outName) {
    const htmlRaw = fs.readFileSync(path.join(__dirname, htmlName), 'utf8');
    const appJs = fs.readFileSync(path.join(__dirname, bundleRel), 'utf8');
    const siteMatch = htmlRaw.match(/<script>\s*window\.__PINK_XMAS_SITE__[^<]*<\/script>/i);
    const siteTag = siteMatch ? `${siteMatch[0]}\n` : '';

    let html = htmlRaw.replace(
        /<link\s+rel="stylesheet"\s+href="\.\/css\/style\.css"\s*\/?>/i,
        () => `<style>\n${cssRaw}\n</style>`
    );

    html = html.replace(/<script>\s*window\.__PINK_XMAS_SITE__[^<]*<\/script>\s*/i, '');

    const dualScripts = /<script defer src="\.\/dist\/bgm-data\.js[^"]*"><\/script>\s*<script defer src="\.\/dist\/app(?:\.blank)?\.bundle\.js[^"]*"><\/script>/i;
    const appOnly = /<script defer src="\.\/dist\/app(?:\.blank)?\.bundle\.js[^"]*"><\/script>/i;

    if (dualScripts.test(html)) {
        html = html.replace(
            dualScripts,
            () => `${siteTag}<script>\n${safeScript(bgmJs)}\n</script>\n<script>\n${safeScript(appJs)}\n</script>`
        );
    } else if (appOnly.test(html)) {
        html = html.replace(
            appOnly,
            () => `${siteTag}<script>\n${safeScript(appJs)}\n</script>`
        );
    } else {
        throw new Error(`Script tags not found in ${htmlName}`);
    }

    const outPath = path.join(__dirname, outName);
    fs.writeFileSync(outPath, html, 'utf8');
    const sizeMB = (fs.statSync(outPath).size / (1024 * 1024)).toFixed(2);
    console.log(`Built standalone: ${outPath} (${sizeMB} MB)`);
}

buildStandalone('index.html', 'dist/app.bundle.js', '送给公主的圣诞树.html');
buildStandalone('blank.html', 'dist/app.blank.bundle.js', '粉色圣诞星夜.html');
