"use client";

import { useEffect, useState } from "react";

type Conversation = {
  id: string;
  title: string;
  created_at: string;
  updated_at: string;
};

type Props = {
  activeId: string | null;
  onSelect: (id: string) => void;
  onNew: (conversation: Conversation) => void;
};

export default function ConversationSidebar({
  activeId,
  onSelect,
  onNew,
}: Props) {
  const [conversations, setConversations] =
    useState<Conversation[]>([]);

  const [loading, setLoading] = useState(true);

  async function loadConversations() {
    try {
      const response = await fetch(
        "/api/conversations",
        {
          cache: "no-store",
        }
      );

      if (!response.ok) {
        throw new Error("Failed to load conversations");
      }

      const data = await response.json();

      setConversations(data);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadConversations();
  }, []);

  async function createConversation() {
    try {
      const response = await fetch(
        "/api/conversations",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            title: "New conversation",
          }),
        }
      );

      if (!response.ok) {
        throw new Error(
          "Failed to create conversation"
        );
      }

      const conversation = await response.json();

      setConversations((previous) => [
        conversation,
        ...previous,
      ]);

      onNew(conversation);
    } catch (error) {
      console.error(error);
    }
  }

  async function deleteConversation(
    event: React.MouseEvent,
    id: string
  ) {
    event.stopPropagation();

    const confirmed = window.confirm(
      "Delete this conversation?"
    );

    if (!confirmed) return;

    try {
      const response = await fetch(
        `/api/conversations/${id}`,
        {
          method: "DELETE",
        }
      );

      if (!response.ok) {
        throw new Error(
          "Failed to delete conversation"
        );
      }

      setConversations((previous) =>
        previous.filter(
          (conversation) =>
            conversation.id !== id
        )
      );

      if (activeId === id) {
        await createConversation();
      }
    } catch (error) {
      console.error(error);
    }
  }

  return (
    <aside className="flex h-full w-72 flex-col border-r bg-white">
      <div className="border-b p-4">
        <button
          onClick={createConversation}
          className="w-full rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-indigo-700"
        >
          + New conversation
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-3">
        <div className="mb-3 px-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
          Conversations
        </div>

        {loading && (
          <p className="px-2 py-3 text-sm text-slate-400">
            Loading...
          </p>
        )}

        {!loading &&
          conversations.length === 0 && (
            <p className="px-2 py-3 text-sm text-slate-400">
              No conversations yet.
            </p>
          )}

        <div className="space-y-1">
          {conversations.map((conversation) => (
            <button
              key={conversation.id}
              onClick={() =>
                onSelect(conversation.id)
              }
              className={`group flex w-full items-center justify-between rounded-xl px-3 py-3 text-left text-sm transition ${
                activeId === conversation.id
                  ? "bg-indigo-50 text-indigo-700"
                  : "text-slate-700 hover:bg-slate-50"
              }`}
            >
              <span className="truncate pr-2">
                {conversation.title}
              </span>

              <span
                onClick={(event) =>
                  deleteConversation(
                    event,
                    conversation.id
                  )
                }
                className="hidden text-slate-400 hover:text-red-500 group-hover:block"
              >
                ×
              </span>
            </button>
          ))}
        </div>
      </div>
    </aside>
  );
}