/**
 * Custom Babel plugin to transform import.meta.url to a string literal
 * This allows Jest (which uses babel-jest with CommonJS transform) to handle ESM files
 * that use import.meta.url for __filename/__dirname polyfill
 */

export default function importMetaUrlPlugin({ types: t }, options) {
  const replacement = options?.importMetaUrlReplacement || 'file:///C:/mock/app.js';
  return {
    name: 'transform-import-meta-url',
    visitor: {
      MetaProperty(path) {
        if (path.node.meta.name === 'import' && path.node.property.name === 'meta') {
          // This is `import.meta` - check if it's followed by `.url`
          const parent = path.parentPath;
          if (parent.isMemberExpression() && parent.node.property.name === 'url') {
            // Replace `import.meta.url` with a string literal
            parent.replaceWith(t.stringLiteral(replacement));
          }
        }
      },
    },
  };
}