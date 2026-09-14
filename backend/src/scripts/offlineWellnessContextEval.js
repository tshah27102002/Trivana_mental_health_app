/**
 * Offline evaluation harness (shadow-mode precursor).
 *
 * Usage:
 *   node backend/src/scripts/offlineWellnessContextEval.js <userId> "<query>"
 *
 * This script prints the tool output payload shape and citations for a single query.
 * It does NOT call any LLMs. It is intended to verify:
 * - tool output is stable JSON
 * - risk flags are bounded/explainable
 * - retrieval returns reasonable supporting docs
 */

import connectDB from '../config/database-serverless.js';
import VanaWellnessToolService from '../services/vanaWellnessToolService.js';

async function main() {
  const userId = process.argv[2];
  const query = process.argv[3] || '';

  if (!userId) {
    // eslint-disable-next-line no-console
    console.error('Usage: node backend/src/scripts/offlineWellnessContextEval.js <userId> "<query>"');
    process.exit(1);
  }

  await connectDB();

  const svc = new VanaWellnessToolService();
  const result = await svc.getWellnessContext(userId, { query });

  // eslint-disable-next-line no-console
  console.log(JSON.stringify(result, null, 2));
  process.exit(0);
}

main().catch(err => {
  // eslint-disable-next-line no-console
  console.error(err);
  process.exit(1);
});

