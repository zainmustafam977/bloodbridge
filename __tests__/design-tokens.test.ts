import { colors, spacing } from '../src/theme';

// No @types/node in this project; require() is how existing tests reach
// Node built-ins under Jest.
declare const __dirname: string;
const fs = require('fs');
const path = require('path');

/**
 * RB-013: spacing literals must not bypass the design tokens. Scans the
 * app source (theme.ts itself defines the scale) for numeric
 * padding/margin/gap values.
 */
function sourceFiles(dir: string): string[] {
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .flatMap((entry: { name: string; isDirectory: () => boolean }) => {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        return sourceFiles(full);
      }
      return /\.tsx?$/.test(entry.name) ? [full] : [];
    });
}

describe('RB-013 spacing tokens', () => {
  it('no numeric padding/margin/gap literals outside theme.ts', () => {
    const root = path.join(__dirname, '..');
    const files = [
      path.join(root, 'App.tsx'),
      ...sourceFiles(path.join(root, 'src')),
    ].filter(f => !f.endsWith(path.join('src', 'theme.ts')));
    const offenders: string[] = [];
    for (const file of files) {
      const text = fs.readFileSync(file, 'utf8');
      const matches = text.match(/\b(?:padding|margin|gap)[A-Za-z]*: \d+/g);
      if (matches) {
        offenders.push(`${path.relative(root, file)}: ${matches.join(', ')}`);
      }
    }
    expect(offenders).toEqual([]);
  });

  it('scale is the consolidated 8-step rhythm (RC-009)', () => {
    expect(spacing).toEqual({
      hairline: 2,
      xxs: 4,
      xs: 8,
      sm: 12,
      md: 16,
      lg: 24,
      xl: 32,
      xxl: 44,
    });
    expect(Object.keys(spacing)).toHaveLength(8);
  });
});

/** WCAG relative-luminance contrast ratio between two #RRGGBB colours. */
function contrastRatio(a: string, b: string): number {
  const luminance = (hex: string): number => {
    const channels = [1, 3, 5].map(
      i => parseInt(hex.slice(i, i + 2), 16) / 255,
    );
    const linear = channels.map(c =>
      c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4),
    );
    return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
  };
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

describe('RB-028 amber contrast', () => {
  it('amber text clears 5:1 on amberSoft, white and paper', () => {
    expect(
      contrastRatio(colors.amber, colors.amberSoft),
    ).toBeGreaterThanOrEqual(5);
    expect(contrastRatio(colors.amber, colors.surface)).toBeGreaterThanOrEqual(
      5,
    );
    expect(contrastRatio(colors.amber, colors.paper)).toBeGreaterThanOrEqual(5);
  });
});
