/**
 * Node tests for default text color following the system theme (#109).
 * Bundles the library CSS/HTML parser (no HarmonyOS device required).
 */
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(__dirname, '..');
const fontColorEntry = join(repoRoot, 'library/src/main/ets/common/utils/fontColor.ts');
const parserEntry = join(repoRoot, 'library/src/main/ets/common/utils/html/html-parser.ts');

function bundle(entry) {
  const outDir = mkdtempSync(join(tmpdir(), 'hprichtext-fontcolor-'));
  const outfile = join(outDir, 'bundle.cjs');
  const result = spawnSync('npx', [
    '--yes',
    'esbuild',
    entry,
    '--bundle',
    '--platform=node',
    '--format=cjs',
    `--outfile=${outfile}`
  ], { encoding: 'utf8' });
  if (result.status !== 0) {
    throw new Error(`esbuild failed for ${entry}:\n${result.stderr || result.stdout}`);
  }
  return createRequire(import.meta.url)(outfile);
}

function findFirstElement(nodes, tag) {
  if (!nodes?.length) {
    return undefined;
  }
  for (const node of nodes) {
    if (node.node === 'element' && (!tag || node.tag === tag)) {
      return node;
    }
    const child = findFirstElement(node.nodes, tag);
    if (child) {
      return child;
    }
  }
  return undefined;
}

function collectFontColors(nodes, acc = []) {
  if (!nodes?.length) {
    return acc;
  }
  for (const node of nodes) {
    const color = node?.artUIStyleObject?.fontColor;
    if (color !== undefined) {
      acc.push(color);
    }
    collectFontColors(node.nodes, acc);
  }
  return acc;
}

function assertEqual(actual, expected, message) {
  if (actual !== expected) {
    throw new Error(`${message}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
  }
}

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

const { hasExplicitFontColor, resolveBaseFontColor } = bundle(fontColorEntry);
const HTMLParser = bundle(parserEntry).default;
const SYSTEM_TOKEN = { id: 1, type: 10001, params: ['sys.color.font_primary'] };

assertEqual(hasExplicitFontColor(undefined), false, 'undefined is unset');
assertEqual(hasExplicitFontColor(null), false, 'null is unset');
assertEqual(hasExplicitFontColor(''), false, 'empty string is unset');
assertEqual(hasExplicitFontColor('#000000'), true, 'explicit black is kept');
assertEqual(hasExplicitFontColor('#ecd88d'), true, 'explicit hex is kept');
assertEqual(hasExplicitFontColor(SYSTEM_TOKEN), true, 'Resource token is explicit');

assertEqual(resolveBaseFontColor(undefined, SYSTEM_TOKEN), SYSTEM_TOKEN,
  'unset color falls back to system token');
assertEqual(resolveBaseFontColor('', SYSTEM_TOKEN), SYSTEM_TOKEN,
  'empty color falls back to system token');
assertEqual(resolveBaseFontColor('#fe89c7', SYSTEM_TOKEN), '#fe89c7',
  'caller baseFontColor is not overridden');
assertEqual(resolveBaseFontColor('#000000', SYSTEM_TOKEN), '#000000',
  'explicit #000000 is not replaced');

const unsetParser = new HTMLParser({
  content: '<p>未设置颜色的文本</p><div>div 文本</div><span>span 文本</span>'
});
const unsetResult = unsetParser.html2json();
const unsetColors = collectFontColors(unsetResult.nodes);
assert(unsetColors.every((color) => color !== '#000000' && color !== '#ff000000'),
  `unset HTML must not bake light-theme black, got ${JSON.stringify(unsetColors)}`);
assertEqual(findFirstElement(unsetResult.nodes, 'p')?.artUIStyleObject?.fontColor, undefined,
  'p has no hardcoded fontColor when baseFontColor is unset');
assertEqual(findFirstElement(unsetResult.nodes, 'div')?.artUIStyleObject?.fontColor, undefined,
  'div has no hardcoded fontColor when baseFontColor is unset');

const optionParser = new HTMLParser({
  content: '<p>基准色<p><font color="red">红</font></p></p>',
  baseFontColor: '#ecd88d'
});
const optionResult = optionParser.html2json();
assertEqual(findFirstElement(optionResult.nodes, 'p')?.artUIStyleObject?.fontColor, '#ecd88d',
  'RichTextOption.baseFontColor reaches tag defaults');
assertEqual(findFirstElement(optionResult.nodes, 'font')?.artUIStyleObject?.fontColor, 'red',
  'explicit font color attribute is not overridden');

const cssParser = new HTMLParser({
  content: '<p style="color:#fe89c7">粉</p><p>跟随基准</p>',
  baseFontColor: '#333333'
});
const cssResult = cssParser.html2json();
const cssNodes = [];
function collectByTag(nodes, tag, acc) {
  if (!nodes?.length) {
    return acc;
  }
  for (const node of nodes) {
    if (node.node === 'element' && node.tag === tag) {
      acc.push(node);
    }
    collectByTag(node.nodes, tag, acc);
  }
  return acc;
}
const pNodes = collectByTag(cssResult.nodes, 'p', cssNodes);
assertEqual(pNodes[0]?.artUIStyleObject?.fontColor, '#fe89c7',
  'inline CSS color overrides baseFontColor');
assertEqual(pNodes[1]?.artUIStyleObject?.fontColor, '#333333',
  'sibling without color still uses caller baseFontColor');

const resourceParser = new HTMLParser({
  content: '<p>资源色</p>',
  baseFontColor: SYSTEM_TOKEN
});
assertEqual(findFirstElement(resourceParser.html2json().nodes, 'p')?.artUIStyleObject?.fontColor,
  SYSTEM_TOKEN, 'Resource baseFontColor is passed through');

const viewFiles = [
  'library/src/main/ets/components/hprichtext/HPRichText.ets',
  'library/src/main/ets/components/hprichtext/HPRichTextV2.ets',
  'library/src/main/ets/components/hprichtext/ObservedHPRichText.ets',
  'library/src/main/ets/components/hprichtext/builder/span.ets',
  'library/src/main/ets/components/hprichtext/builder/textInput.ets',
  'library/src/main/ets/components/hprichtext/builder/textArea.ets'
];
for (const relative of viewFiles) {
  const source = readFileSync(join(repoRoot, relative), 'utf8');
  if (!source.includes("$r('sys.color.font_primary')")) {
    throw new Error(`${relative} does not apply sys.color.font_primary for unset text color`);
  }
  if (source.includes("?? '#000000'") || source.includes('fontColor: Color.Black')) {
    throw new Error(`${relative} still hardcodes a light-theme default color`);
  }
}

const commonSource = readFileSync(
  join(repoRoot, 'library/src/main/ets/components/hprichtext/common.ets'), 'utf8');
assert(commonSource.includes("$r('sys.color.font_primary')"),
  'common.ets must resolve unset baseFontColor to sys.color.font_primary');
assert(!commonSource.includes("'#000000'"),
  'common.ets must not default fontColor to #000000');

const parserSource = readFileSync(parserEntry, 'utf8');
assert(!parserSource.includes("= '#000000'"),
  'html-parser must not default baseFontColor to #000000');

console.log('default font color theme tests passed');
