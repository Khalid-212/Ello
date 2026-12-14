"use client";

import { useActionState } from "react";
import { inviteMemberAction, type TeamActionState } from "@/app/actions/team";

const INITIAL: TeamActionState = {};

export function InviteForm() {
  const [state, action, pending] = useActionState(inviteMemberAction, INITIAL);

  return (
    <form className="invite-form" action={action}>
      <label className="field">
        <span>Email</span>
        <input id="invite-email" name="email" type="email" required />
      </label>
      <label className="field">
        <span>Role</span>
        <select id="invite-role" name="role" defaultValue="staff">
          <option value="staff">Staff</option>
          <option value="admin">Admin</option>
        </select>
      </label>
      <button className="answer" type="submit" disabled={pending}>
        {pending ? "Sending" : "Send invite"}
      </button>
      {state.error ? <p className="form-error">{state.error}</p> : null}
      {state.ok ? <p className="form-notice">{state.ok}</p> : null}
    </form>
  );
}
