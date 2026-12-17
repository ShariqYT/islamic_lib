import { LoaderCircle } from "lucide-react";

/** A persistent live region announces request progress without obscuring the form. */
export function AuthPending({ pending, message }: { pending: boolean; message: string }) {
  return (
    <div className="auth-pending" role="status" aria-live="polite" aria-atomic="true">
      {pending ? <><LoaderCircle className="ui-spinner" size={17} aria-hidden="true" /><span>{message} <span className="auth-pending-hint">Please wait.</span></span></> : null}
    </div>
  );
}
