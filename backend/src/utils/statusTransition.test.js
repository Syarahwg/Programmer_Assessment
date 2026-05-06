const { VALID_TRANSITIONS, isValidTransition } = require('./statusTransition');

const ALL_STATUSES = ['New', 'Assigned', 'In Progress', 'Job Done', 'Reviewed', 'Closed'];

describe('VALID_TRANSITIONS', () => {
  test('exports a map covering all six statuses', () => {
    expect(Object.keys(VALID_TRANSITIONS)).toEqual(ALL_STATUSES);
  });

  test('Closed has no valid next statuses', () => {
    expect(VALID_TRANSITIONS['Closed']).toEqual([]);
  });
});

describe('isValidTransition — valid (single-step) transitions', () => {
  test('New → Assigned is valid', () => {
    expect(isValidTransition('New', 'Assigned')).toBe(true);
  });

  test('Assigned → In Progress is valid', () => {
    expect(isValidTransition('Assigned', 'In Progress')).toBe(true);
  });

  test('In Progress → Job Done is valid', () => {
    expect(isValidTransition('In Progress', 'Job Done')).toBe(true);
  });

  test('Job Done → Reviewed is valid', () => {
    expect(isValidTransition('Job Done', 'Reviewed')).toBe(true);
  });

  test('Reviewed → Closed is valid', () => {
    expect(isValidTransition('Reviewed', 'Closed')).toBe(true);
  });
});

describe('isValidTransition — skipping steps is invalid', () => {
  test('New → In Progress (skip Assigned) is invalid', () => {
    expect(isValidTransition('New', 'In Progress')).toBe(false);
  });

  test('New → Job Done is invalid', () => {
    expect(isValidTransition('New', 'Job Done')).toBe(false);
  });

  test('New → Reviewed is invalid', () => {
    expect(isValidTransition('New', 'Reviewed')).toBe(false);
  });

  test('New → Closed is invalid', () => {
    expect(isValidTransition('New', 'Closed')).toBe(false);
  });

  test('Assigned → Job Done (skip In Progress) is invalid', () => {
    expect(isValidTransition('Assigned', 'Job Done')).toBe(false);
  });

  test('In Progress → Reviewed (skip Job Done) is invalid', () => {
    expect(isValidTransition('In Progress', 'Reviewed')).toBe(false);
  });

  test('Job Done → Closed (skip Reviewed) is invalid', () => {
    expect(isValidTransition('Job Done', 'Closed')).toBe(false);
  });
});

describe('isValidTransition — Closed → anything is invalid', () => {
  test.each(ALL_STATUSES)('Closed → %s is invalid', (target) => {
    expect(isValidTransition('Closed', target)).toBe(false);
  });
});

describe('isValidTransition — backwards transitions are invalid', () => {
  test('Assigned → New is invalid', () => {
    expect(isValidTransition('Assigned', 'New')).toBe(false);
  });

  test('In Progress → Assigned is invalid', () => {
    expect(isValidTransition('In Progress', 'Assigned')).toBe(false);
  });

  test('Closed → Reviewed is invalid', () => {
    expect(isValidTransition('Closed', 'Reviewed')).toBe(false);
  });
});

describe('isValidTransition — unknown status returns false', () => {
  test('unknown from-status returns false', () => {
    expect(isValidTransition('Pending', 'Assigned')).toBe(false);
  });

  test('undefined from-status returns false', () => {
    expect(isValidTransition(undefined, 'Assigned')).toBe(false);
  });

  test('null from-status returns false', () => {
    expect(isValidTransition(null, 'New')).toBe(false);
  });

  test('empty string from-status returns false', () => {
    expect(isValidTransition('', 'New')).toBe(false);
  });

  test('valid from-status with unknown to-status returns false', () => {
    expect(isValidTransition('New', 'Unknown')).toBe(false);
  });
});
