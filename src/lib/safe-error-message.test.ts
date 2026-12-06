import { expect, it } from 'vitest';
import { safeErrorMessage } from './safe-error-message';

it('keeps actionable structural exceptions', () => {
  const message = "Cannot read properties of undefined (reading 'procs')";
  expect(safeErrorMessage(new TypeError(message))).toBe(message);
  expect(safeErrorMessage(new TypeError('draft.conds.map is not a function'))).toBe('map is not a function');
});

it('never returns freeform exception text, URLs or dynamic property names', () => {
  const identity = ['12', 'AB', 'CD', '34'].join('');
  expect(safeErrorMessage(new TypeError(`Cannot read properties of undefined (reading '${identity}')`))).toBe('TypeError — détails masqués.');
  expect(safeErrorMessage(new Error(`Session ${identity}`))).not.toContain(identity);
  expect(safeErrorMessage(new Error(`Objects are not valid as a React child (found: object with keys {${identity}})`)))
    .toBe('Objects are not valid as a React child');
  expect(safeErrorMessage(new Error(`Minified React error #31; visit https://react.dev/errors/31?args[]=${identity}`)))
    .toBe('Minified React error #31');

  expect(safeErrorMessage(new TypeError(`Failed to fetch dynamically imported module: https://example.test/${identity}`)))
    .toBe('Failed to fetch dynamically imported module');
});
