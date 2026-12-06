const properties = new Set([
  'conds', 'procs', 'results', 'rat', 'nodes', 'interfaces', 'period', 'scope',
  'variableColumns', 'customColumns', 'n', 'c', 'draft', 'includes', 'map', 'filter',
  'find', 'some', 'every', 'length', 'trim', 'toLowerCase',
]);
const errorTypes = ['TypeError', 'ReferenceError', 'RangeError', 'SyntaxError'];

// Match fixed diagnostic forms only. Arbitrary messages can embed packet
// payloads, query values, subscriber identifiers or URLs.
export function safeErrorMessage(error: unknown): string {
  if (!(error instanceof Error)) return 'Erreur de chargement non identifiée.';
  const {name, message} = error;
  const field = /^Cannot read properties of (undefined|null) \(reading '([A-Za-z]+)'\)$/.exec(message);
  if (field && properties.has(field[2]!)) return message;
  const operation = /^(?:\S+\.)?(includes|map|filter|find|some|every|trim|toLowerCase) is not a function$/.exec(message);
  if (operation) return `${operation[1]} is not a function`;
  if (message.startsWith('Objects are not valid as a React child (')) return 'Objects are not valid as a React child';
  const reactCode = /^Minified React error #(\d{1,4});/.exec(message);
  if (reactCode) return `Minified React error #${reactCode[1]}`;
  if (message === 'Maximum call stack size exceeded' || message === 'Invalid time value' || message === 'Cannot convert object to primitive value' ||
      message === 'Failed to fetch' || message === 'Load failed') return message;
  const chunk = /^(?:Failed to fetch dynamically imported module|Importing a module script failed)(?:[.:]|$)/.exec(message);
  if (chunk) return chunk[0].replace(/[.:]$/, '');
  return errorTypes.includes(name) ? `${name} — détails masqués.` : 'Erreur de chargement — détails masqués.';
}
