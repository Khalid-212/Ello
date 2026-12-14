import { canManageMembers, listTeam, mapAuthRole } from "@ello/core";
import {
  removeMemberAction,
  updateMemberRoleAction,
} from "@/app/actions/team";
import { InviteForm } from "@/components/invite-form";
import { requirePageMember } from "@/lib/session";

export const instant = false;

export default async function TeamPage() {
  const member = await requirePageMember();
  const team = await listTeam(member.organizationId);
  const manage = canManageMembers(member.role);

  return (
      <main className="page page-read">
        <header className="page-head">
          <p className="page-eyebrow">Settings</p>
          <h1>Team</h1>
          <p>
            Owners and admins can invite admin or staff. Invites expire after 7
            days. The last owner cannot be removed.
          </p>
        </header>

        {manage ? (
          <article className="panel">
            <h2>Invite</h2>
            <InviteForm />
          </article>
        ) : (
          <p className="panel-note">Staff can view the team but cannot invite.</p>
        )}

        <article className="panel">
          <h2>Members</h2>
          <div className="table-wrap">
            <table className="desk-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Role</th>
                  {manage ? <th></th> : null}
                </tr>
              </thead>
              <tbody>
                {team.members.map((item) => (
                  <tr key={item.id}>
                    <td>{item.user.name}</td>
                    <td className="cell-wrap" title={item.user.email}>
                      {item.user.email}
                    </td>
                    <td>
                      {manage && item.role !== "owner" ? (
                        <form className="member-role-form" action={updateMemberRoleAction}>
                          <input type="hidden" name="memberId" value={item.id} />
                          <select name="role" defaultValue={item.role}>
                            <option value="admin">Admin</option>
                            <option value="staff">Staff</option>
                          </select>
                          <button className="ghost-link" type="submit">
                            Save
                          </button>
                        </form>
                      ) : (
                        item.role
                      )}
                    </td>
                    {manage ? (
                      <td>
                        {item.user.id !== member.user.id || item.role !== "owner" ? (
                          <form action={removeMemberAction}>
                            <input
                              type="hidden"
                              name="memberIdOrEmail"
                              value={item.id}
                            />
                            <button className="ghost-link" type="submit">
                              Remove
                            </button>
                          </form>
                        ) : (
                          "—"
                        )}
                      </td>
                    ) : null}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </article>

        {manage && team.invitations.length > 0 ? (
          <article className="panel">
            <h2>Pending invites</h2>
            <ul className="hours-list">
              {team.invitations.map((invite) => (
                <li key={invite.id}>
                  {invite.email} · {mapAuthRole(invite.role)} · expires{" "}
                  {invite.expiresAt.toLocaleDateString("en-US")}
                </li>
              ))}
            </ul>
          </article>
        ) : null}
      </main>
  );
}
