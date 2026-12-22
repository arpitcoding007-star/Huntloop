import { LogOut } from "lucide-react";

/**
 * "Sign out" for the screens outside a workspace: onboarding and the
 * workspace picker (design/navigation/PLAN.md M-10). Someone mid-setup could
 * not sign out or change account without leaving the flow. A form POST, as
 * in the workspace shell: sign-out changes state, so it is never a link.
 */
export function SignOutButton({ className = "", compact = false }: { className?: string; /** The icon alone on a phone, still named for a screen reader. */ compact?: boolean }) {
  return (
    <form method="post" action="/auth/signout" className={className}>
      <button
        type="submit"
        className="hl-focusable hl-hit inline-flex h-8 items-center whitespace-nowrap gap-1.5 rounded-md px-2 text-ui text-fg-secondary transition-colors duration-(--hl-duration-fast) hover:bg-hover hover:text-fg"
      >
        <LogOut aria-hidden className="size-4" strokeWidth={1.75} />
        <span className={compact ? "max-sm:sr-only" : undefined}>Sign out</span>
      </button>
    </form>
  );
}
