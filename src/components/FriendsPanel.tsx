import { useState } from 'react';
import { Send, UserPlus, Users } from 'lucide-react';
import type { ChatMessage, UserProfile } from '../core/types';

interface FriendRecord {
  id: string;
  requesterUsername: string;
  addresseeUsername: string;
  status: string;
}

interface FriendsPanelProps {
  variant: 'sidebar-widget' | 'full-community';
  currentUser: UserProfile | null;
  friends: FriendRecord[];
  messages: ChatMessage[];
  ranks: UserProfile[];
  onRequireAuth: () => void;
  onSendMessage: (content: string) => Promise<void>;
  onAddFriend: (username: string) => Promise<void>;
  onOpenCommunity?: () => void;
}

export function FriendsPanel({
  variant,
  currentUser,
  friends,
  messages,
  ranks,
  onRequireAuth,
  onSendMessage,
  onAddFriend,
  onOpenCommunity,
}: FriendsPanelProps) {
  const [chatInput, setChatInput] = useState('');
  const [friendName, setFriendName] = useState('');

  if (variant === 'sidebar-widget') {
    const recentUsers = ranks.slice(0, 3);
    return (
      <section className="rounded-xl border border-white/10 bg-[#101419] p-5">
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <h3 className="font-display text-lg font-bold text-white">Actividad Reciente</h3>
          {onOpenCommunity && (
            <button
              type="button"
              onClick={onOpenCommunity}
              className="text-xs font-semibold text-[#39FF14] hover:underline"
            >
              Comunidad
            </button>
          )}
        </div>

        <div className="mt-3 divide-y divide-white/10">
          {recentUsers.length === 0 ? (
            <p className="py-4 text-xs text-[#94A3B8]">
              Registra jugadores locales en CRAK LOGIN para ver su actividad en la red.
            </p>
          ) : (
            recentUsers.map((u) => (
              <div key={u.id} className="flex items-center gap-3 py-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#39FF14]/15 font-display text-sm font-bold text-[#39FF14]">
                  {u.displayName.slice(0, 2).toUpperCase()}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-bold text-white">{u.displayName}</p>
                  <p className="truncate text-[11px] text-[#94A3B8]">
                    {u.rankTier} · {u.xp} XP · {u.wins}V/{u.losses}D
                  </p>
                </div>
              </div>
            ))
          )}
        </div>
      </section>
    );
  }

  return (
    <div className="space-y-8">
      <div className="border-b border-white/10 pb-5">
        <h1 className="font-display text-3xl font-extrabold text-white">CRAK COMMUNITY</h1>
        <p className="mt-1 text-sm text-[#94A3B8]">
          Amigos conectados en tu router y chat LAN en tiempo real vía WebSocket local.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="space-y-4 rounded-xl border border-white/10 bg-[#101419] p-6 lg:col-span-5">
          <h2 className="flex items-center gap-2 font-display text-2xl font-bold text-white">
            <Users className="h-5 w-5 text-[#39FF14]" />
            <span>Lista de Amigos LAN</span>
          </h2>

          {currentUser ? (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!friendName.trim()) return;
                await onAddFriend(friendName);
                setFriendName('');
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={friendName}
                onChange={(e) => setFriendName(e.target.value)}
                placeholder="Usuario LAN del amigo..."
                className="flex-1 rounded-lg border border-white/15 bg-[#07090B] px-3 py-2 text-xs text-white"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#39FF14] px-3.5 py-2 text-xs font-bold text-[#07090B]"
              >
                <UserPlus className="h-3.5 w-3.5" />
                <span>Agregar</span>
              </button>
            </form>
          ) : (
            <button
              type="button"
              onClick={onRequireAuth}
              className="rounded-lg bg-[#39FF14] px-4 py-2 text-xs font-bold text-[#07090B]"
            >
              Inicia sesión para agregar amigos
            </button>
          )}

          <div className="divide-y divide-white/10">
            {friends.length === 0 ? (
              <p className="py-4 text-xs text-[#94A3B8]">Sin amigos agregados aún.</p>
            ) : (
              friends.map((f) => {
                const other =
                  f.requesterUsername === currentUser?.username ? f.addresseeUsername : f.requesterUsername;
                return (
                  <div key={f.id} className="flex items-center justify-between py-3 text-sm">
                    <span className="font-semibold text-white">{other}</span>
                    <span className="font-mono-tabular text-xs text-[#39FF14]">En red local</span>
                  </div>
                );
              })
            )}
          </div>
        </div>

        <div className="rounded-xl border border-white/10 bg-[#101419] p-6 lg:col-span-7">
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <h2 className="font-display text-2xl font-bold text-white">Chat General (#lan-general)</h2>
            <span className="font-mono-tabular text-xs text-[#39FF14]">WebSocket LAN</span>
          </div>

          <div className="mt-4 h-72 space-y-2.5 overflow-y-auto rounded-lg border border-white/10 bg-[#07090B] p-4">
            {messages.length === 0 ? (
              <p className="text-xs text-[#94A3B8]">No hay mensajes en el canal todavía.</p>
            ) : (
              messages.map((m) => (
                <div key={m.id} className="flex items-baseline justify-between gap-4 border-b border-white/5 pb-2">
                  <div>
                    <span className="text-xs font-bold text-[#39FF14]">{m.senderUsername}</span>
                    <span className="ml-2 text-sm text-[#E2E8F0]">{m.content}</span>
                  </div>
                  <span className="shrink-0 font-mono-tabular text-[11px] text-[#64748B]">
                    {new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
              ))
            )}
          </div>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!currentUser) {
                onRequireAuth();
                return;
              }
              if (!chatInput.trim()) return;
              await onSendMessage(chatInput);
              setChatInput('');
            }}
            className="mt-4 flex gap-3"
          >
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder={currentUser ? 'Escribe un mensaje LAN...' : 'Inicia sesión para chatear'}
              aria-label="Mensaje de chat LAN"
              className="flex-1 rounded-lg border border-white/15 bg-[#07090B] px-3.5 py-2 text-sm text-white placeholder-[#64748B] focus:border-[#39FF14] focus:outline-none"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#39FF14] px-4 py-2 text-xs font-bold text-[#07090B]"
            >
              <Send className="h-3.5 w-3.5" />
              <span>Enviar</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
