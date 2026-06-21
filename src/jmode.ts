import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { checkRecord, fixNewlinesInStrings } from './checker.ts';

type CliOptions = {
  file: string;
  fixNewlines: boolean;
  help: boolean;
};

function parseArgs(argv: string[]): CliOptions {
  let file = '';
  let fixNewlines = false;
  let help = false;
  for (const arg of argv) {
    if (arg === '--fix-newlines') {
      fixNewlines = true;
    } else if (arg === '--help' || arg === '-h') {
      help = true;
    } else if (arg.startsWith('-')) {
      throw new Error(`unknown option: ${arg}`);
    } else if (!file) {
      file = arg;
    } else {
      throw new Error(`unexpected argument: ${arg}`);
    }
  }
  return { file, fixNewlines, help };
}

function usage(): string {
  return [
    'Usage: jmode <file.jsonl> [--fix-newlines]',
    '',
    'Checks each JSONL record for strict JSON.',
    '--fix-newlines escapes raw newlines inside strings before checking.',
  ].join(String.fromCharCode(10));
}

function main(argv: string[]): number {
  let options: CliOptions;
  try {
    options = parseArgs(argv);
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    console.error(usage());
    return 2;
  }
  if (options.help) {
    console.log(usage());
    return 0;
  }
  if (!options.file) {
    console.error(usage());
    return 2;
  }
  let raw: string;
  try {
    raw = readFileSync(options.file, 'utf8');
  } catch (error) {
    console.error(`cannot read ${options.file}: ${error instanceof Error ? error.message : String(error)}`);
    return 2;
  }
  let text = raw;
  if (options.fixNewlines) {
    const fixed = fixNewlinesInStrings(text);
    text = fixed.text;
    if (fixed.count > 0) console.error(`fixed ${fixed.count} raw newline(s) inside strings`);
  }
  const rawLines = text.split(String.fromCharCode(10));
  const lines = rawLines.map((line) => line.endsWith(String.fromCharCode(13)) ? line.slice(0, -1) : line);
  let checked = 0;
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (line.trim() === '') continue;
    checked += 1;
    const result = checkRecord(line);
    if (!result.ok) {
      console.error(`${options.file}:${i + 1}: byte ${result.index}: ${result.message}`);
      return 1;
    }
  }
  console.log(`${checked} record(s) valid`);
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = main(process.argv.slice(2));
}

export { main, parseArgs, usage };
