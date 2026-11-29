import { LogOut } from "lucide-react";

/**
 * "Sign out" for the screens outside a workspace: onboarding and the
 * workspace picker (design/navigation/PLAN.md M-10). Someone mid-setup could
 * not sign out or change account without leaving the flow. A form POST, as
 * in the workspace shell: sign-out changes state, so it is never a link.
 */
export function SignOutButton({ className = "" }: { className?: string }) {
  return (
    <form method="post" action="/auth/signout" className={className}>
      <button
        type="submit"
        className="hl-focusable hl-hit inline-flex h-8 items-center gap-1.5 rounded-md px-2 text-ui text-fg-secondary transition-colors duration-(--hl-duration-fast) hover:bg-hover hover:text-fg"
      >
        <LogOut aria-hidden className="size-4" strokeWidth={1.75} />
        Sign out
      </button>
    </form>
  );
}
