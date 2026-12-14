import { countContacts, listContacts } from "@ello/core";
import { ContactImportForm } from "@/components/contact-import-form";
import { formatPhone } from "@/lib/desk";
import { requirePageMember } from "@/lib/session";

export const instant = false;

export default async function ContactsPage() {
  const member = await requirePageMember();
  const [contacts, total] = await Promise.all([
    listContacts(member.ctx),
    countContacts(member.ctx),
  ]);

  return (
    <main className="page">
      <header className="page-head">
        <p className="page-eyebrow">Contacts</p>
        <h1>Contacts</h1>
        <p className="dashboard-sub">
          Import from a Texta CSV. A campaign can dial only contacts with
          outbound voice consent who are not on the do-not-call list.
        </p>
      </header>

      <section className="sheet">
        <section className="sheet-section">
          <div className="panel-head">
            <h2>Import</h2>
            <span className="panel-note">{total} on file</span>
          </div>
          <ContactImportForm />
        </section>

        <section className="sheet-section">
          <div className="panel-head">
            <h2>Directory</h2>
          </div>
          {contacts.length === 0 ? (
            <p className="dash-empty">
              No contacts yet. Paste a Texta export above to get started.
            </p>
          ) : (
            <div className="table-wrap">
              <table className="desk-table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Phone</th>
                    <th>Source</th>
                    <th>Consent</th>
                  </tr>
                </thead>
                <tbody>
                  {contacts.map((contact) => (
                    <tr key={contact.id}>
                      <td>{contact.fullName?.trim() || "—"}</td>
                      <td className="desk-when">
                        {formatPhone(contact.phoneE164)}
                      </td>
                      <td>{contact.source === "TEXTA_CSV" ? "Texta" : "Manual"}</td>
                      <td>
                        {contact.consents.length > 0 ? (
                          <span className="tag tag-booked">Voice OK</span>
                        ) : (
                          <span className="tag tag-muted">None</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </section>
    </main>
  );
}
