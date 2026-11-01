// Renders docs/REFERENCE.md to HTML at build time. Ported verbatim from
// vite-plugin-docs.ts, where this fed the virtual:docs module; now it feeds
// the prerendered docs.html directly (src/docs.js keeps that prerender).
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Marked } from '../vendor/marked.esm.js';

const DOCS_PATH = resolve(import.meta.dirname, '../../docs/REFERENCE.md');

/**
 * Optional Markdown appended to the reference, for notes about one particular
 * instance (who runs it, how to reach them). Relative to the working directory.
 */
function operatorDocsPath() {
  const path = process.env.OPERATOR_DOCS;
  return path ? resolve(path) : undefined;
}

// Box-drawing characters come from whatever fallback font has them, at that
// font's width, so diagrams drawn with them don't line up with the text.
// Each run (└───, ───┘ or ───) becomes one span, exactly as many characters
// wide, that CSS draws with borders; browsers snap borders to whole pixels,
// so the lines stay crisp at any zoom. The characters stay inside
// (transparent) so copying still works.
const BOX_RUNS = [
  [/^└─*$/, 'l'],
  [/^─*┘$/, 'r'],
  [/^─+$/, 'h'],
];

function drawBoxChars(html) {
  return html.replace(/<pre>[\s\S]*?<\/pre>/g, (pre) =>
    pre.replace(/└─*|─*┘|─+/g, (run) => {
      const kind = BOX_RUNS.find(([re]) => re.test(run))[1];
      return `<span class="bx bx-${kind}" style="--n:${[...run].length}">${run}</span>`;
    }),
  );
}

function slugify(text) {
  return text
    .toLowerCase()
    .replace(/<[^>]+>/g, '')
    .replace(/&[a-z]+;/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

/** Renders docs/REFERENCE.md to HTML. Example URLs keep their {origin} placeholder. */
export function renderDocs() {
  const extra = operatorDocsPath();
  const md = readFileSync(DOCS_PATH, 'utf8') + (extra ? '\n' + readFileSync(extra, 'utf8') : '');
  const marked = new Marked({
    renderer: {
      heading({ tokens, depth }) {
        const html = this.parser.parseInline(tokens);
        const id = slugify(html);
        return `<h${depth} id="${id}"><a class="anchor" href="#${id}" aria-hidden="true">#</a>${html}</h${depth}>\n`;
      },
    },
  });
  return drawBoxChars(marked.parse(md, { async: false }))
    .replace(/<table>/g, '<div class="table-wrap"><table>')
    .replace(/<\/table>/g, '</table></div>');
}
