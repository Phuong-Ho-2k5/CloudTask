export function Icon({ type }: { type: 'edit' | 'delete' | 'plus' | 'logout' | 'check' }) {
  const glyphs = { edit: '✎', delete: '×', plus: '+', logout: '↪', check: '✓' };
  return (
    <span className="glyph" aria-hidden="true">
      {glyphs[type]}
    </span>
  );
}
