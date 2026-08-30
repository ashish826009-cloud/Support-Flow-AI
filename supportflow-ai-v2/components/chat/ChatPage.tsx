"use client";

import { useEffect, useState } from "react";
import ConversationSidebar from "./ConversationSidebar";
import MessageBubble from "./MessageBubble";

type Conversation = {
  id: string;
  title: string;
  created_at: string;
  updated_at: string;
};

type Message = {
  id?: string;
  role: "user" | "assistant";
  content: string;
};

export default function ChatPage() {
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [loadingMessages, setLoadingMessages] = useState(false);

  useEffect(() => {
    initializeChat();
  }, []);

  async function initializeChat() {
    try {
      const response = await fetch("/api/conversations");

      if (!response.ok) {
        throw new Error("Failed to load conversations");
      }

      const conversations: Conversation[] =
        await response.json();

      if (conversations.length > 0) {
        setActiveId(conversations[0].id);
        await loadMessages(conversations[0].id);
      } else {
        await createConversation();
      }
    } catch (error) {
      console.error("Initialization error:", error);
    }
  }

  async function createConversation() {
    try {
      const response = await fetch("/api/conversations", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          title: "New conversation",
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to create conversation");
      }

      const conversation: Conversation =
        await response.json();

      setActiveId(conversation.id);
      setMessages([]);
    } catch (error) {
      console.error("Create conversation error:", error);
    }
  }

  async function loadMessages(conversationId: string) {
    setLoadingMessages(true);

    try {
      const response = await fetch(
        `/api/conversations/${conversationId}/messages`
      );

      if (!response.ok) {
        throw new Error("Failed to load messages");
      }

      const data: Message[] = await response.json();

      setMessages(data);
    } catch (error) {
      console.error("Load messages error:", error);
      setMessages([]);
    } finally {
      setLoadingMessages(false);
    }
  }

  async function selectConversation(id: string) {
    setActiveId(id);
    await loadMessages(id);
  }

  function handleNew(conversation: Conversation) {
    setActiveId(conversation.id);
    setMessages([]);
  }

  async function sendMessage() {
    const text = input.trim();

    if (!text || loading || !activeId) {
      return;
    }

    setInput("");

    setMessages((previous) => [
      ...previous,
      {
        role: "user",
        content: text,
      },
      {
        role: "assistant",
        content: "",
      },
    ]);

    setLoading(true);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          conversationId: activeId,
          message: text,
        }),
      });

      if (!response.ok) {
        let errorMessage = "AI request failed";

        try {
          const data = await response.json();

          if (data.error) {
            errorMessage = data.error;
          }
        } catch {
          // Ignore JSON parsing errors
        }

        throw new Error(errorMessage);
      }

      if (!response.body) {
        throw new Error("AI returned no response");
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();

      let assistantText = "";

      while (true) {
        const { done, value } = await reader.read();

        if (done) {
          break;
        }

        const chunk = decoder.decode(value, {
          stream: true,
        });

        assistantText += chunk;

        setMessages((previous) => {
          const updated = [...previous];

          updated[updated.length - 1] = {
            role: "assistant",
            content: assistantText,
          };

          return updated;
        });
      }
    } catch (error) {
      console.error("Chat error:", error);

      const errorMessage =
        error instanceof Error
          ? error.message
          : "Something went wrong";

      setMessages((previous) => {
        const updated = [...previous];

        updated[updated.length - 1] = {
          role: "assistant",
          content: `⚠️ ${errorMessage}`,
        };

        return updated;
      });
    } finally {
      setLoading(false);
    }
  }

  function handleKeyDown(
    event: React.KeyboardEvent<HTMLTextAreaElement>
  ) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      sendMessage();
    }
  }

  return (
    <main className="flex h-[calc(100vh-64px)] overflow-hidden bg-slate-50">
      <ConversationSidebar
        activeId={activeId}
        onSelect={selectConversation}
        onNew={handleNew}
      />

      <section className="flex min-w-0 flex-1 flex-col">
        {/* Header */}
        <header className="border-b bg-white px-6 py-4">
          <h1 className="text-lg font-semibold text-slate-900">
            AI Support Agent
          </h1>

          <p className="text-sm text-slate-500">
            Your intelligent customer support assistant
          </p>
        </header>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto">
          <div className="mx-auto flex max-w-4xl flex-col gap-5 p-6">
            {loadingMessages && (
              <div className="py-10 text-center text-sm text-slate-400">
                Loading conversation...
              </div>
            )}

            {!loadingMessages && messages.length === 0 && (
              <div className="flex min-h-[55vh] items-center justify-center">
                <div className="text-center">
                  <div className="mb-5 text-5xl">✨</div>

                  <h2 className="text-2xl font-bold text-slate-900">
                    How can I help?
                  </h2>

                  <p className="mt-2 text-slate-500">
                    Ask your AI support agent a question.
                  </p>

                  <div className="mt-6 flex flex-wrap justify-center gap-2">
                    <button
                      onClick={() =>
                        setInput(
                          "How can I reset my password?"
                        )
                      }
                      className="rounded-xl border bg-white px-4 py-2 text-sm text-slate-600 hover:bg-slate-50"
                    >
                      Reset password
                    </button>

                    <button
                      onClick={() =>
                        setInput(
                          "How do I contact customer support?"
                        )
                      }
                      className="rounded-xl border bg-white px-4 py-2 text-sm text-slate-600 hover:bg-slate-50"
                    >
                      Contact support
                    </button>
                  </div>
                </div>
              </div>
            )}

            {messages.map((message, index) => (
              <MessageBubble
                key={message.id ?? `${index}-${message.role}`}
                role={message.role}
                content={
                  message.content ||
                  (loading &&
                  index === messages.length - 1
                    ? "Thinking..."
                    : "")
                }
              />
            ))}
          </div>
        </div>

        {/* Input */}
        <div className="border-t bg-white p-4">
          <div className="mx-auto max-w-4xl">
            <div className="flex items-end gap-3">
              <textarea
                value={input}
                onChange={(event) =>
                  setInput(event.target.value)
                }
                onKeyDown={handleKeyDown}
                disabled={loading || !activeId}
                rows={1}
                placeholder="Ask your support question..."
                className="min-h-[52px] flex-1 resize-none rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 disabled:bg-slate-100"
              />

              <button
                onClick={sendMessage}
                disabled={
                  loading ||
                  !input.trim() ||
                  !activeId
                }
                className="rounded-2xl bg-indigo-600 px-6 py-3 font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {loading ? "Sending..." : "Send"}
              </button>
            </div>

            <p className="mt-2 text-center text-xs text-slate-400">
              Enter to send • Shift + Enter for a new line
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}