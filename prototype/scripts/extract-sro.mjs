import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const htmlPath = path.resolve(
  __dirname,
  '../../initial-sources/previous-brainstorming/council-results/sro-kb-portal.html'
);
const outPath = path.resolve(__dirname, '../src/data/sroCanonical.json');

const html = fs.readFileSync(htmlPath, 'utf8');
const match = html.match(
  /<script[^>]*type=["']application\/json["'][^>]*id=["']sro-canonical-data["'][^>]*>([\s\S]*?)<\/script>/
);

if (!match) {
  throw new Error(`Could not find #sro-canonical-data in ${htmlPath}`);
}

const data = JSON.parse(match[1]);

// Apply Council drift fix #1:
// Ensure any KB-C12-01 / CorruptedBitFault modality reference reports NormativeFault
if (Array.isArray(data.articles)) {
  for (const article of data.articles) {
    const hasCorruptedBitFault =
      article.kb_id === 'KB-C12-01' ||
      article.id === 'KB-C12-01' ||
      (Array.isArray(article.sro_mapping?.fault_classes) &&
        article.sro_mapping.fault_classes.some((fc) =>
          String(fc).includes('CorruptedBitFault')
        ));
    if (hasCorruptedBitFault && article.sro_mapping) {
      article.sro_mapping.fault_modality = 'NormativeFault';
    }
  }
}

// Also normalize any string occurrences of CorruptedBitFault in glossary if needed
if (Array.isArray(data.glossary)) {
  for (const term of data.glossary) {
    if (
      term.id === 'CorruptedBitFault' ||
      String(term.term || term.label_en || '').includes('CorruptedBitFault')
    ) {
      term.fault_modality = 'NormativeFault';
      if (typeof term.definition_en === 'string') {
        term.definition_en = term.definition_en.replace(/PrivativeFault/g, 'NormativeFault');
      }
      if (typeof term.definition_id === 'string') {
        term.definition_id = term.definition_id.replace(/PrivativeFault/g, 'NormativeFault');
      }
    }
  }
}

// Apply Council drift fix #2:
// Ensure EOL jurisdiction metadata matches SQL/SHACL S2
if (Array.isArray(data.eol_states)) {
  for (const eol of data.eol_states) {
    if (eol.id === 'ClinicalDeath' || eol.name === 'ClinicalDeath') {
      eol.jurisdiction = ['DiagnosticTool', 'Technician'];
      if (!eol.vital_metric) {
        eol.vital_metric = 'batteryHealthPct < 80';
      }
    }
    if (eol.id === 'LegalDeath' || eol.name === 'LegalDeath') {
      eol.jurisdiction = ['Carrier', 'Regulator', 'Manufacturer'];
    }
  }
}

fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, JSON.stringify(data, null, 2) + '\n', 'utf8');

console.log(
  `Extracted SRO canonical data to ${outPath}: ` +
    `${data.categories?.length ?? 0} categories, ` +
    `${data.articles?.length ?? 0} articles, ` +
    `${data.triage_steps?.length ?? 0} triage steps, ` +
    `${data.topology_edges?.length ?? 0} topology edges, ` +
    `${data.glossary?.length ?? 0} glossary terms, ` +
    `${data.levels?.length ?? 0} skill levels.`
);
