import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, extractErrorMessage } from '../../lib/api';
import { formatDateTime } from '../../lib/utils';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge, statusVariant } from '../../components/ui/Badge';
import { PageSpinner } from '../../components/ui/Spinner';
import { useToast } from '../../components/ui/Toast';

interface Ticket {
  id: string;
  category: string;
  subject: string;
  status: string;
  createdAt: string;
  updatedAt: string;
}

interface Message {
  id: string;
  senderRole: string;
  body: string;
  createdAt: string;
}

export function SupportTicketPage() {
  const { id } = useParams<{ id: string }>();
  const toast = useToast();
  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [reply, setReply] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);

  const load = async () => {
    if (!id) return;
    const res = await api.get(`/api/support/${id}`);
    const data = res.data.data as { ticket: Ticket; messages: Message[] };
    setTicket(data.ticket);
    setMessages(data.messages);
  };

  useEffect(() => {
    let mounted = true;
    load()
      .catch((err) => {
        if (mounted) toast.error(extractErrorMessage(err));
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const send = async () => {
    if (!id || reply.trim().length === 0) return;
    setSending(true);
    try {
      await api.post(`/api/support/${id}/reply`, { message: reply });
      setReply('');
      await load();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setSending(false);
    }
  };

  if (loading) return <PageSpinner />;
  if (!ticket) return null;

  return (
    <div className="space-y-6">
      <Link to="/dashboard/support" className="text-sm text-brand-700 hover:text-brand-800">
        Back to support
      </Link>

      <Card>
        <div className="flex items-start justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold text-slate-900">{ticket.subject}</h1>
            <p className="mt-1 text-xs text-slate-500">
              {ticket.category.replace(/_/g, ' ')} · {formatDateTime(ticket.createdAt)}
            </p>
          </div>
          <Badge variant={statusVariant(ticket.status)}>{ticket.status.replace(/_/g, ' ')}</Badge>
        </div>
      </Card>

      <Card>
        <ul className="space-y-4">
          {messages.map((m) => (
            <li key={m.id} className={m.senderRole === 'user' ? 'text-right' : ''}>
              <div
                className={`inline-block max-w-xl rounded-lg px-4 py-3 text-sm ${
                  m.senderRole === 'user' ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-900'
                }`}
              >
                <p className="whitespace-pre-line">{m.body}</p>
              </div>
              <p className="mt-1 text-xs text-slate-400">
                {m.senderRole} · {formatDateTime(m.createdAt)}
              </p>
            </li>
          ))}
        </ul>

        <div className="mt-6">
          <label className="label">Reply</label>
          <textarea
            className="input min-h-[100px]"
            value={reply}
            onChange={(e) => setReply(e.target.value)}
          />
          <div className="mt-3 flex justify-end">
            <Button onClick={send} loading={sending}>Send reply</Button>
          </div>
        </div>
      </Card>
    </div>
  );
}