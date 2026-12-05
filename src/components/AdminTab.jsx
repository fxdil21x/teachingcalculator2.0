import { useState } from "react";
import { BellRing, Send } from "lucide-react";

export default function AdminTab({ users, onApprove, onReject, onDelete, onSendNotification }) {
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [sendError, setSendError] = useState("");
  const [sendResult, setSendResult] = useState("");

  async function submitNotification(event) {
    event.preventDefault();
    setIsSending(true);
    setSendError("");
    setSendResult("");
    try {
      const result = await onSendNotification(title, message);
      setSendResult(
        result.devices === 0
          ? result.message
          : `Sent to ${result.sent} device${result.sent === 1 ? "" : "s"}${result.failed ? `; ${result.failed} failed` : ""}.`,
      );
      setTitle("");
      setMessage("");
    } catch (error) {
      setSendError(error.message);
    } finally {
      setIsSending(false);
    }
  }

  return (
    <div className="tab-content active">
      <h2>Admin Panel</h2>
      <form onSubmit={submitNotification} className="my-5 space-y-4 rounded-2xl border border-blue-400/30 bg-slate-900/60 p-4 sm:p-5">
        <div className="flex items-center gap-2">
          <BellRing className="text-blue-300" size={20} />
          <h3 className="text-lg font-semibold text-slate-100">Send Notification</h3>
        </div>
        <p className="text-sm text-slate-400">
          Send a push message to approved users who enabled notifications on their devices.
        </p>
        <div>
          <label htmlFor="notification-title">Title</label>
          <input
            id="notification-title"
            type="text"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            maxLength={100}
            placeholder="Notification title"
            required
          />
        </div>
        <div>
          <label htmlFor="notification-message">Message</label>
          <textarea
            id="notification-message"
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            maxLength={1000}
            rows={4}
            placeholder="Write an update for your users"
            className="mb-2 w-full resize-y rounded-xl border border-slate-700 bg-slate-900/70 px-3 py-2 text-slate-100 outline-none transition placeholder:text-slate-500 focus:border-blue-400"
            required
          />
        </div>
        {sendError && <p className="text-sm text-red-300" role="alert">{sendError}</p>}
        {sendResult && <p className="text-sm text-emerald-300" role="status">{sendResult}</p>}
        <button type="submit" className="btn-primary mt-0 flex w-full items-center justify-center gap-2 sm:w-auto" disabled={isSending}>
          <Send size={16} />
          {isSending ? "Sending..." : "Send to enabled devices"}
        </button>
      </form>
      <div>
        {users.length === 0 && <p>No users found.</p>}
        {users.map((user) => (
          <div className="entry-item" key={user.id}>
            <div>
              <strong>{user.email}</strong>
              <br />
              <small>Status: {user.status}</small>
            </div>
            <div className="admin-actions">
              <button type="button" onClick={() => onApprove(user.id)}>
                Approve
              </button>
              <button type="button" className="reject" onClick={() => onReject(user.id)}>
                Reject
              </button>
              <button type="button" className="reject" onClick={() => onDelete(user.id, user.email)}>
                Delete
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
