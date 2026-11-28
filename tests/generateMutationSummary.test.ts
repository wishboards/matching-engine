import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import nodeConsole from 'node:console';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { generateSummary } from '../scripts/generate-mutation-summary.js';

describe('generateSummary', () => {
  let tempDir: string;
  let reportPath: string;
  let summaryPath: string;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mutation-summary-test-'));
    reportPath = path.join(tempDir, 'mutation.json');
    summaryPath = path.join(tempDir, 'summary.md');
  });

  afterEach(() => {
    vi.restoreAllMocks();
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it('logs and returns without writing when summaryPath is empty or missing', () => {
    const logSpy = vi.spyOn(nodeConsole, 'log').mockImplementation(() => {});

    generateSummary(reportPath, '');
    generateSummary(reportPath, undefined);

    expect(logSpy).toHaveBeenCalledTimes(2);
    expect(logSpy).toHaveBeenCalledWith('No summaryPath provided. Exiting.');
    expect(fs.existsSync(summaryPath)).toBe(false);
  });

  it('writes missing-report markdown when reportPath does not exist', () => {
    generateSummary(reportPath, summaryPath);

    const content = fs.readFileSync(summaryPath, 'utf8');
    expect(content).toContain('## Stryker Mutation Testing');
    expect(content).toContain('Stryker mutation JSON report was not found');
  });

  it('logs an error and writes error markdown on malformed JSON', () => {
    const errorSpy = vi.spyOn(nodeConsole, 'error').mockImplementation(() => {});
    fs.writeFileSync(reportPath, '{ invalid json', 'utf8');

    generateSummary(reportPath, summaryPath);

    expect(errorSpy).toHaveBeenCalledOnce();
    const content = fs.readFileSync(summaryPath, 'utf8');
    expect(content).toContain('## Stryker Mutation Testing');
    expect(content).toContain('Error parsing mutation JSON report:');
  });

  it('logs an error and writes error markdown when data.files is missing', () => {
    const errorSpy = vi.spyOn(nodeConsole, 'error').mockImplementation(() => {});
    fs.writeFileSync(reportPath, JSON.stringify({ schemaVersion: '1' }), 'utf8');

    generateSummary(reportPath, summaryPath);

    expect(errorSpy).toHaveBeenCalledOnce();
    const content = fs.readFileSync(summaryPath, 'utf8');
    expect(content).toContain('Error parsing mutation JSON report:');
  });

  it('falls back to 100.00% when files is empty', () => {
    const logSpy = vi.spyOn(nodeConsole, 'log').mockImplementation(() => {});
    fs.writeFileSync(reportPath, JSON.stringify({ files: {} }), 'utf8');

    generateSummary(reportPath, summaryPath);

    expect(logSpy).toHaveBeenCalledWith(
      'Successfully appended mutation summary to GITHUB_STEP_SUMMARY'
    );
    const content = fs.readFileSync(summaryPath, 'utf8');
    expect(content).toContain('### 📊 Overall Mutation Score: **100.00%**');
    expect(content).toContain('| **Total Mutants** | 0 |');
    expect(content).not.toContain('**No Coverage**');
    expect(content).not.toContain('**Compile Errors**');
    expect(content).not.toContain('**Runtime Errors**');
    expect(content).not.toContain('**Ignored**');
  });

  it('counts all mutant statuses including unknown default and omits zero conditional rows', () => {
    vi.spyOn(nodeConsole, 'log').mockImplementation(() => {});
    fs.writeFileSync(
      reportPath,
      JSON.stringify({
        files: {
          'src/a.ts': {
            mutants: [
              { status: 'Killed' },
              { status: 'Killed' },
              { status: 'Survived' },
              { status: 'Timeout' },
              { status: 'UnknownStatus' },
            ],
          },
        },
      }),
      'utf8'
    );

    generateSummary(reportPath, summaryPath);

    const content = fs.readFileSync(summaryPath, 'utf8');
    // killed=2, timeout=1, survived=1 + 1 (UnknownStatus) = 2; total=5; score = (2+1)/5 = 60.00%
    expect(content).toContain('### 📊 Overall Mutation Score: **60.00%**');
    expect(content).toContain('| **Total Mutants** | 5 |');
    expect(content).toContain('| **Killed** | 2 |');
    expect(content).toContain('| **Survived** | 2 ⚠️ |');
    expect(content).toContain('| **Timeout** | 1 |');
    expect(content).not.toContain('**No Coverage**');
    expect(content).not.toContain('**Compile Errors**');
    expect(content).not.toContain('**Runtime Errors**');
    expect(content).not.toContain('**Ignored**');
  });

  it('renders conditional rows only when NoCoverage, CompileError, RuntimeError, or Ignored > 0', () => {
    vi.spyOn(nodeConsole, 'log').mockImplementation(() => {});
    fs.writeFileSync(
      reportPath,
      JSON.stringify({
        files: {
          'src/a.ts': {
            mutants: [
              { status: 'Killed' },
              { status: 'NoCoverage' },
              { status: 'CompileError' },
              { status: 'RuntimeError' },
              { status: 'Ignored' },
            ],
          },
          'src/empty.ts': {
            mutants: [{ status: 'CompileError' }],
          },
        },
      }),
      'utf8'
    );

    generateSummary(reportPath, summaryPath);

    const content = fs.readFileSync(summaryPath, 'utf8');
    // grandTotal = killed(1) + survived(0) + timeout(0) + noCoverage(1) = 2
    // total mutants row = 2 + compileError(2) + runtimeError(1) + ignored(1) = 6
    expect(content).toContain('### 📊 Overall Mutation Score: **50.00%**');
    expect(content).toContain('| **Total Mutants** | 6 |');
    expect(content).toContain('| **No Coverage** | 1 |');
    expect(content).toContain('| **Compile Errors** | 2 |');
    expect(content).toContain('| **Runtime Errors** | 1 |');
    expect(content).toContain('| **Ignored** | 1 |');
    expect(content).toContain('| 🟢 `src/empty.ts` | **100.00%** | 0 | 0 | 0 | 0 |');
  });

  it('sorts files ascending by score and assigns threshold emojis (>=80 🟢, >=60 🟡, <60 🔴)', () => {
    vi.spyOn(nodeConsole, 'log').mockImplementation(() => {});
    fs.writeFileSync(
      reportPath,
      JSON.stringify({
        files: {
          'src/high.ts': {
            mutants: [
              { status: 'Killed' },
              { status: 'Killed' },
              { status: 'Killed' },
              { status: 'Killed' },
              { status: 'Survived' }, // 4/5 = 80.00% -> 🟢
            ],
          },
          'src/low.ts': {
            mutants: [
              { status: 'Killed' },
              { status: 'Survived' }, // 1/2 = 50.00% -> 🔴
            ],
          },
          'src/mid.ts': {
            mutants: [
              { status: 'Killed' },
              { status: 'Killed' },
              { status: 'Timeout' },
              { status: 'Survived' },
              { status: 'Survived' }, // 3/5 = 60.00% -> 🟡
            ],
          },
        },
      }),
      'utf8'
    );

    generateSummary(reportPath, summaryPath);

    const content = fs.readFileSync(summaryPath, 'utf8');
    const lowIdx = content.indexOf('| 🔴 `src/low.ts` | **50.00%** |');
    const midIdx = content.indexOf('| 🟡 `src/mid.ts` | **60.00%** |');
    const highIdx = content.indexOf('| 🟢 `src/high.ts` | **80.00%** |');

    expect(lowIdx).toBeGreaterThan(-1);
    expect(midIdx).toBeGreaterThan(lowIdx);
    expect(highIdx).toBeGreaterThan(midIdx);
  });

  it('appends to an existing summaryPath without overwriting prior content', () => {
    vi.spyOn(nodeConsole, 'log').mockImplementation(() => {});
    fs.writeFileSync(summaryPath, '# Existing Summary\n\n', 'utf8');
    fs.writeFileSync(reportPath, JSON.stringify({ files: {} }), 'utf8');

    generateSummary(reportPath, summaryPath);

    const content = fs.readFileSync(summaryPath, 'utf8');
    expect(content.startsWith('# Existing Summary\n\n## Stryker Mutation Testing Summary')).toBe(
      true
    );
  });
});
