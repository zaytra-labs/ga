module.exports = {
  // Print width: 80 is standard for readability, especially in code reviews
  printWidth: 80,

  // Tab width: 2 spaces is common in modern JavaScript/TypeScript projects
  tabWidth: 2,

  // Use spaces instead of tabs for better cross-editor compatibility
  useTabs: false,

  // Semicolons: required for better code clarity and ASI safety
  semi: true,

  // Single quotes: consistent with ESLint config and common practice
  singleQuote: true,

  // Quote props: only when needed (as-needed) for cleaner code
  quoteProps: 'as-needed',

  // JSX quotes: single quotes for consistency
  jsxSingleQuote: true,

  // Trailing commas: ES5 compatible (objects, arrays, etc.)
  trailingComma: 'es5',

  // Bracket spacing: spaces inside object literals { foo: bar }
  bracketSpacing: true,

  // JSX bracket same line: false for better readability
  bracketSameLine: false,

  // Arrow function parentheses: always for clarity
  arrowParens: 'always',

  // Range: format entire file
  rangeStart: 0,
  rangeEnd: Infinity,

  // Require pragma: no, format all files
  requirePragma: false,

  // Insert pragma: no, don't add @prettier comments
  insertPragma: false,

  // Prose wrap: preserve natural wrapping
  proseWrap: 'preserve',

  // HTML whitespace sensitivity: css (respect CSS display property)
  htmlWhitespaceSensitivity: 'css',

  // Vue files: don't format script/style indentation
  vueIndentScriptAndStyle: false,

  // End of line: lf (Unix-style) for cross-platform compatibility
  endOfLine: 'lf',

  // Embedded language formatting: auto
  embeddedLanguageFormatting: 'auto',

  // Single attribute per line: false (keep multiple attributes on same line)
  singleAttributePerLine: false,
};
