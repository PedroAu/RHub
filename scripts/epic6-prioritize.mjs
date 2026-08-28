#!/usr/bin/env node
import { scanAndClassify } from '../packages/knowledge/src/ingestion.ts';
import { buildPrioritySummary, selectPriorityBatch } from '../packages/knowledge/src/prioritization.ts';

const args = new Set(process.argv.slice(2));
const currentRoot = process.env.RHUB_EPIC6_CURRENT_ROOT ?? '/Volumes/NO NAME/Backups/01_RH-CURSOS_ATUAL';
const historyRoot = process.env.RHUB_EPIC6_HISTORY_ROOT ?? '/Volumes/NO NAME/Backups/02_RH-CURSOS_HISTORICO';
const fiscalRoot = process.env.RHUB_EPIC6_FISCAL_ROOT ?? '/Volumes/NO NAME/Backups/05_FISCAL_NFE';
const maxBytesRaw = process.env.EPIC6_PRIORITY_MAX_BYTES ?? [...args].find((arg) => arg.startsWith('--max-bytes='))?.slice('--max-bytes='.length);
const maxFilesRaw = process.env.EPIC6_PRIORITY_MAX_FILES ?? [...args].find((arg) => arg.startsWith('--max-files='))?.slice('--max-files='.length);
const maxPriority = process.env.EPIC6_PRIORITY_MAX_PRIORITY ?? [...args].find((arg) => arg.startsWith('--max-priority='))?.slice('--max-priority='.length) ?? 'B';
const categoriesRaw = process.env.EPIC6_PRIORITY_CATEGORIES ?? [...args].find((arg) => arg.startsWith('--categories='))?.slice('--categories='.length);
const categories = categoriesRaw ? categoriesRaw.split(',').map((value) => value.trim()).filter(Boolean) : undefined;
const files = await scanAndClassify({ '01_RH-CURSOS_ATUAL': currentRoot, '02_RH-CURSOS_HISTORICO': historyRoot, '05_FISCAL_NFE': fiscalRoot }, { hashEligibleCategories: categories });
const eligible = files.filter((file) => file.classificationStatus === 'eligible');
const selection = selectPriorityBatch(eligible, {
  maxBytes: maxBytesRaw ? Number(maxBytesRaw) : Number.POSITIVE_INFINITY,
  maxFiles: maxFilesRaw ? Number(maxFilesRaw) : Number.POSITIVE_INFINITY,
  maxPriority,
  categories,
});
process.stdout.write(`${JSON.stringify({
  filesScanned: files.length,
  eligible: eligible.length,
  summary: buildPrioritySummary(files),
  selection: {
    selectedFiles: selection.selected.length,
    selectedBytes: selection.selectedBytes,
    deferredFiles: selection.deferred.length,
    deferredBytes: selection.deferredBytes,
    excludedFiles: selection.excluded.length,
  },
}, null, 2)}\n`);
