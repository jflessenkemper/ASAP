/**
 * Pre-process australia.svg at build time:
 *   - Recolor all fills to #888888
 *   - Remove all strokes
 * This avoids doing regex replacements at runtime in the browser.
 *
 * Usage: node scripts/process-australia-svg.js
 */
const fs = require('fs');
const path = require('path');

const src = path.resolve(__dirname, '..', 'public', 'australia.svg');
const dest = path.resolve(__dirname, '..', 'public', 'australia-grey.svg');

if (!fs.existsSync(src)) {
  console.error('Error: public/australia.svg not found');
  process.exit(1);
}

const svgText = fs.readFileSync(src, 'utf-8');
const recolored = svgText
  .replace(/fill="[^"]*"/g, 'fill="#888888"')
  .replace(/stroke="[^"]*"/g, 'stroke="none"');

fs.writeFileSync(dest, recolored);
console.log('Wrote pre-processed SVG to public/australia-grey.svg');
