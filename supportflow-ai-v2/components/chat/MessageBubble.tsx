"use client";

type MessageBubbleProps = {
  role: "user" | "assistant";
  content: string;
};

export default function MessageBubble({
  role,
  content,
}: MessageBubbleProps) {
  const isUser = role === "user";

  return (
    <div
      className={`flex ${
        isUser ? "justify-end" : "justify-start"
      }`}
    >
      <div
        className={`max-w-[80%] rounded-2xl px-4 py-3 text-sm leading-6 ${
          isUser
            ? "bg-indigo-600 text-white"
            : "bg-slate-100 text-slate-900"
        }`}
      >
        <div className="whitespace-pre-wrap">
          {content}
        </div>
      </div>
    </div>
  );
}