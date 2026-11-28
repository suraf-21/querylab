const CLAUSE_KEYWORDS = [
  'SELECT',
  'FROM',
  'WHERE',
  'ORDER BY',
  'GROUP BY',
  'HAVING',
  'LIMIT',
  'OFFSET',
  'INNER JOIN',
  'LEFT JOIN',
  'RIGHT JOIN',
  'FULL JOIN',
  'JOIN',
  'ON',
  'UNION ALL',
  'UNION',
  'INSERT INTO',
  'VALUES',
  'UPDATE',
  'SET',
  'DELETE FROM',
  'RETURNING'
];

export function formatSqlQuery(raw: string): string {
  if (!raw.trim()) return raw;
  let formatted = raw.replace(/\s+/g, ' ').trim();

  for (const kw of CLAUSE_KEYWORDS) {
    const regex = new RegExp(`\\b${kw}\\b`, 'gi');
    formatted = formatted.replace(regex, `\n${kw}`);
  }

  return formatted
    .replace(/^\n+/, '')
    .replace(/,\s*/g, ',\n  ')
    .trim();
}