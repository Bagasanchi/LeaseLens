// Lawyer and admin review actions that the Vercel filter in proxy.ts lets through.
// Each route checks the sign-in; the database checks the role and review state.
const UUID = "[0-9a-fA-F-]{36}";
const REVIEW_ACTIONS = [
  new RegExp(`^/api/lawyer/checks/${UUID}/(claim|findings|approve)$`),
  new RegExp(`^/api/lawyer/findings/${UUID}\\.\\d{1,4}$`),
  new RegExp(`^/api/admin/checks/${UUID}/reassign$`),
  new RegExp(`^/api/admin/lawyers/${UUID}/(verify|reject|suspend)$`),
  /^\/api\/admin\/lawyers$/,
];

export function isReviewAction(path: string): boolean {
  return REVIEW_ACTIONS.some((pattern) => pattern.test(path));
}
