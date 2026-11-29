import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const frontendRoot = path.resolve(__dirname, '..');
const srcDir = path.join(frontendRoot, 'src');

const errors = [];

function fail(group, detail) {
  errors.push(`[${group}] ${detail}`);
}

function getRuleBody(css, escapedSelector) {
  const regex = new RegExp(`${escapedSelector}\\s*\\{([^}]*)\\}`, 'm');
  const match = css.match(regex);
  return match ? match[1] : null;
}

function walkFiles(dir, extensions) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(fullPath, extensions));
    } else if (extensions.some((ext) => entry.name.endsWith(ext))) {
      results.push(fullPath);
    }
  }
  return results;
}

// 1. Contrato de clases base en src/style.css
const stylePath = path.join(srcDir, 'style.css');
if (!fs.existsSync(stylePath)) {
  fail('style.css', 'No se encontró src/style.css');
} else {
  const css = fs.readFileSync(stylePath, 'utf8');

  const inputBody = getRuleBody(css, '\\.ff-input');
  if (!inputBody) {
    fail('style.css', 'Falta la definición de .ff-input');
  } else {
    for (const req of [
      { label: 'width: 100%', re: /width\s*:\s*100%/ },
      { label: 'min-width: 0', re: /min-width\s*:\s*0/ },
      { label: 'padding:', re: /padding\s*:/ },
      { label: 'font-size:', re: /font-size\s*:/ },
    ]) {
      if (!req.re.test(inputBody)) {
        fail('style.css', `.ff-input debe definir "${req.label}"`);
      }
    }
  }

  for (const btnClass of ['.ff-btn-primary', '.ff-btn-usd', '.ff-btn-secondary']) {
    const escaped = btnClass.replace('.', '\\.');
    const body = getRuleBody(css, escaped);
    if (!body) {
      fail('style.css', `Falta la definición de ${btnClass}`);
    } else if (!/padding\s*:/.test(body)) {
      fail('style.css', `${btnClass} debe definir "padding:"`);
    }

    const disabledRuleRe = new RegExp(
      `[^{}]*${escaped}:disabled[^{}]*\\{[^}]*opacity\\s*:`,
      'm',
    );
    if (!disabledRuleRe.test(css)) {
      fail('style.css', `${btnClass}:disabled debe definir "opacity"`);
    }
  }

  const modalBody = getRuleBody(css, '\\.ff-modal-panel');
  if (!modalBody) {
    fail('style.css', 'Falta la definición de .ff-modal-panel');
  } else {
    if (!/max-height\s*:/.test(modalBody)) {
      fail('style.css', '.ff-modal-panel debe definir "max-height:"');
    }
    if (!/overflow-y\s*:\s*auto/.test(modalBody)) {
      fail('style.css', '.ff-modal-panel debe definir "overflow-y: auto"');
    }
  }
}

// 2. Aislamiento de modales y drawers con <Teleport to="body">
const componentsDir = path.join(srcDir, 'components');
if (fs.existsSync(componentsDir)) {
  const componentFiles = fs
    .readdirSync(componentsDir)
    .filter((name) => name.endsWith('.vue'));

  for (const fileName of componentFiles) {
    const fullPath = path.join(componentsDir, fileName);
    const content = fs.readFileSync(fullPath, 'utf8');
    const templateMatch = content.match(/<template>([\s\S]*)<\/template>/);
    const template = templateMatch ? templateMatch[1] : content;

    if (/\bfixed\s+inset-0\b/.test(template)) {
      if (!/<Teleport\s+to="body"\s*>/.test(template)) {
        fail(
          'modals',
          `src/components/${fileName} usa overlay "fixed inset-0" sin <Teleport to="body">`,
        );
      }
    }
  }
}

// 3. Integridad de modo oscuro (sin clases claras sólidas en src/)
const lightClassRegex =
  /(?:^|[\s"'`:])(bg-white|bg-slate-50|bg-slate-100|text-slate-900|text-slate-800|border-slate-200|bg-teal-50|bg-blue-50|bg-amber-50|bg-rose-50|bg-emerald-50)(?=[\s"'`]|$)/g;

const sourceFiles = walkFiles(srcDir, ['.vue', '.ts', '.css']);
for (const filePath of sourceFiles) {
  const relPath = path.relative(frontendRoot, filePath).replace(/\\/g, '/');
  const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/);

  lines.forEach((line, index) => {
    const matches = [...line.matchAll(lightClassRegex)];
    for (const m of matches) {
      fail(
        'dark-mode',
        `${relPath}:${index + 1} contiene clase clara sólida prohibida "${m[1]}"`,
      );
    }
  });
}

if (errors.length > 0) {
  console.error('❌ check:ui falló con los siguientes errores:');
  for (const err of errors) {
    console.error(`  - ${err}`);
  }
  process.exit(1);
}

console.log('✅ check:ui OK:');
console.log('  1. Contrato de style.css (.ff-input, .ff-btn-*, .ff-modal-panel) válido');
console.log('  2. Aislamiento de modales/drawers (<Teleport to="body">) válido');
console.log('  3. Integridad de modo oscuro en src/ (0 clases claras sólidas)');
