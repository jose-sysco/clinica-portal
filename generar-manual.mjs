// Genera capturas nuevas del portal y el PDF del manual de usuario.
//
// Uso (desde la raíz de clinica-portal, con API y portal levantados):
//   npm i -D playwright && npx playwright install chromium
//   EMAIL=admin@tuclinica.com PASSWORD=xxxx node generar-manual.mjs
//
// Variables opcionales:
//   PORTAL_URL  (default http://localhost:3000)
//   MANUAL_URL  (default PORTAL_URL/manual-usuario.html; puede ser la URL pública)
//   SKIP_SHOTS=1  -> no toma capturas, usa las que ya estén en public/capturas
//   ORG_NAME      -> organización a elegir si el correo pertenece a varias
//   SKIP_HTML=1   -> no reescribe public/manual-usuario.html
//
// Además del PDF, incrusta las capturas nuevas (base64) en public/manual-usuario.html
// para que la página web del manual quede actualizada.

import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const PORTAL = process.env.PORTAL_URL || 'http://localhost:3000'; // API local en 3010
const MANUAL = process.env.MANUAL_URL || `${PORTAL}/manual-usuario.html`;
const OUT_DIR = path.resolve('public/capturas');
const PDF_OUT = path.resolve('Manual-Usuario-Agendia.pdf');
const HTML_FILE = path.resolve('public/manual-usuario.html');

// Mismo orden en que aparecen las imágenes en el manual.
const SHOTS = [
  { file: '01-registro.png',      url: '/register',                   auth: false },
  { file: '02-login.png',         url: '/login',                      auth: false },
  { file: '03-dashboard.png',     url: '/dashboard',                  auth: true },
  { file: '04-nueva-cita.png',    url: '/dashboard/appointments/new', auth: true },
  { file: '05-expedientes.png',   url: '/dashboard/medical-records',  auth: true },
  { file: '06-pacientes.png',     url: '/dashboard/patients',         auth: true },
  { file: '07-inventario.png',    url: '/dashboard/inventory',        auth: true },
  { file: '08-reportes.png',      url: '/dashboard/reports',          auth: true,
    // "Este mes" suele salir vacío en datos de prueba; "Este año" muestra datos reales.
    before: async (page) => {
      await page.getByRole('button', { name: 'Este año' }).click();
      await page.waitForLoadState('networkidle');
    } },
  { file: '09-configuracion.png', url: '/dashboard/settings',         auth: true },
];

const VIEWPORT = { width: 1280, height: 800 };

// Oculta el indicador "N" de Next.js en modo dev para que no salga en las capturas.
async function snap(page, file) {
  await page.addStyleTag({ content: 'nextjs-portal{display:none!important}' });
  // Espera a que terminen las animaciones de entrada (máx. 3 s).
  await page.evaluate(() => Promise.race([
    Promise.all(document.getAnimations().map(a => a.finished.catch(() => {}))),
    new Promise(r => setTimeout(r, 3000)),
  ]));
  await page.screenshot({ path: path.join(OUT_DIR, file) });
}

// Flujo real de src/app/login/page.js:
//   paso "email"      -> input[name=email] + botón "Continuar →"
//   paso "org_picker" -> solo si el correo pertenece a varias organizaciones
//   paso "password"   -> input[name=password] + botón "Iniciar sesión →"
// ORG_NAME (opcional) elige la organización en el selector multi-org.
async function login(page) {
  await page.goto(`${PORTAL}/login`, { waitUntil: 'networkidle' });

  // Paso 1: correo
  const email = page.locator('input[name="email"]');
  await email.fill(process.env.EMAIL);
  await page.getByRole('button', { name: /Continuar/ }).click();

  // Paso 1b (opcional) / Paso 2
  const password = page.locator('input[name="password"]');
  const picker = page.getByRole('heading', { name: /Selecciona tu organización/ });
  const error = page.locator('text=/No encontramos|No pudimos encontrar/');
  await Promise.race([
    password.waitFor(), picker.waitFor(), error.waitFor(),
  ]);
  if (await error.isVisible()) throw new Error('Login: el correo no existe en la API.');
  if (await picker.isVisible()) {
    const orgs = page.locator('button[type="button"]').filter({ hasText: '→' });
    const target = process.env.ORG_NAME
      ? orgs.filter({ hasText: process.env.ORG_NAME }).first()
      : orgs.first();
    await target.click();
    await password.waitFor();
  }

  // Paso 2: contraseña
  await password.fill(process.env.PASSWORD);
  await page.getByRole('button', { name: /Iniciar sesión/ }).click();
  await page.waitForURL(/\/dashboard/, { timeout: 20000 });
}

async function takeShots(browser) {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const ctx = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: 2 });
  const page = await ctx.newPage();

  // Capturas públicas (antes de iniciar sesión)
  for (const s of SHOTS.filter(s => !s.auth)) {
    await page.goto(PORTAL + s.url, { waitUntil: 'networkidle' });
    await snap(page, s.file);
    console.log('✓', s.file);
  }

  if (!process.env.EMAIL || !process.env.PASSWORD) {
    throw new Error('Define EMAIL y PASSWORD para las capturas del dashboard.');
  }
  await login(page);

  for (const s of SHOTS.filter(s => s.auth)) {
    await page.goto(PORTAL + s.url, { waitUntil: 'networkidle' });
    await page.waitForTimeout(800); // deja terminar animaciones / skeletons
    if (s.before) await s.before(page);
    await snap(page, s.file);
    console.log('✓', s.file);
  }
  await ctx.close();
}

async function buildPdf(browser) {
  const page = await browser.newPage();
  await page.goto(MANUAL, { waitUntil: 'networkidle' });

  // Reemplaza las imágenes del manual (en orden) por las capturas nuevas.
  const images = SHOTS.map(s => {
    const p = path.join(OUT_DIR, s.file);
    return fs.existsSync(p) ? 'data:image/png;base64,' + fs.readFileSync(p, 'base64') : null;
  });
  const replaced = await page.evaluate(async (imgs) => {
    const els = [...document.querySelectorAll('img')].filter(i => i.naturalWidth >= 600);
    let n = 0;
    els.forEach((el, i) => { if (imgs[i]) { el.src = imgs[i]; n++; } });
    await Promise.all([...document.images].map(i => i.decode().catch(() => {})));
    return { found: els.length, n };
  }, images);
  console.log(`Imágenes en el manual: ${replaced.found}, reemplazadas: ${replaced.n}`);

  await page.emulateMedia({ media: 'print' });
  await page.pdf({
    path: PDF_OUT,
    format: 'Letter',
    printBackground: true,
    preferCSSPageSize: true,
    margin: { top: '12mm', bottom: '12mm', left: '10mm', right: '10mm' },
  });
  console.log('PDF listo:', PDF_OUT);
}

// Reescribe el src de cada <img> del manual (en orden) con la captura nueva.
function updateHtml() {
  if (process.env.SKIP_HTML || !fs.existsSync(HTML_FILE)) return;
  let i = 0, n = 0;
  const html = fs.readFileSync(HTML_FILE, 'utf8').replace(/<img\b[^>]*>/g, (tag) => {
    const s = SHOTS[i++];
    const p = s && path.join(OUT_DIR, s.file);
    if (!p || !fs.existsSync(p)) return tag;
    n++;
    const data = 'data:image/png;base64,' + fs.readFileSync(p, 'base64');
    return tag.replace(/src="[^"]*"/, `src="${data}"`);
  });
  if (i !== SHOTS.length) console.warn(`⚠ El manual tiene ${i} <img> y SHOTS ${SHOTS.length}; revisa el orden.`);
  fs.writeFileSync(HTML_FILE, html);
  console.log(`HTML actualizado: ${path.relative(process.cwd(), HTML_FILE)} (${n} imágenes)`);
}

const browser = await chromium.launch();
try {
  if (!process.env.SKIP_SHOTS) await takeShots(browser);
  updateHtml();
  await buildPdf(browser);
} finally {
  await browser.close();
}
