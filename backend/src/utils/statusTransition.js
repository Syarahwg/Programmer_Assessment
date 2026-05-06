/**
 * Valid status transitions for service orders.
 * Each key maps to the only status it is allowed to transition to.
 * An empty array means no further transitions are permitted.
 */
const VALID_TRANSITIONS = {
  'New':         ['Assigned'],
  'Assigned':    ['In Progress'],
  'In Progress': ['Job Done'],
  'Job Done':    ['Reviewed'],
  'Reviewed':    ['Closed'],
  'Closed':      []
};

/**
 * Returns true only if transitioning from `from` to `to` is a valid
 * single-step progression in the order status workflow.
 *
 * @param {string} from - Current status
 * @param {string} to   - Desired next status
 * @returns {boolean}
 */
function isValidTransition(from, to) {
  const allowed = VALID_TRANSITIONS[from];
  if (!allowed) return false;
  return allowed.includes(to);
}

module.exports = { VALID_TRANSITIONS, isValidTransition };
