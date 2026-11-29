import { validateSpec } from '../cdm-eligibility';

export const HANDOFF_FORMAT = 'clause-to-cdm.approved-schedule';
export const HANDOFF_VERSION = 1;

export function canonicalJson(x: any): string {
  if (x === null || typeof x !== 'object') return JSON.stringify(x);
  if (Array.isArray(x)) return '[' + x.map(canonicalJson).join(',') + ']';
  return '{' + Object.keys(x).sort().filter(k => x[k] !== undefined)
    .map(k => JSON.stringify(k) + ':' + canonicalJson(x[k])).join(',') + '}';
}

export async function sha256Hex(x: any): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(canonicalJson(x)));
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
}

export async function verifyApprovedSchedule(pkg: any): Promise<string[]> {
  const problems: string[] = [];
  if (!pkg || typeof pkg !== 'object') return ['Not a JSON object'];
  if (pkg.format !== HANDOFF_FORMAT) problems.push(`Unknown format '${pkg.format}'`);
  if (pkg.formatVersion !== HANDOFF_VERSION) problems.push(`Unsupported formatVersion ${pkg.formatVersion}`);
  if (pkg.approval?.status !== 'APPROVED') problems.push('Schedule is not marked APPROVED');
  const sched = pkg.eligibleCollateralSchedule;
  if (!sched || !Array.isArray(sched.criteria)) problems.push('Missing eligibleCollateralSchedule.criteria');
  else {
    if ((await sha256Hex(sched)) !== pkg.integrity?.scheduleSha256) problems.push('Schedule hash does not match — file was altered after approval');
    validateSpec(sched).forEach((e: string) => problems.push(`CDM rule: ${e}`));
  }
  const { packageSha256, ...integrityRest } = pkg.integrity ?? {};
  if ((await sha256Hex({ ...pkg, integrity: integrityRest })) !== packageSha256) problems.push('Package hash does not match — file was altered after export');
  return problems;
}
