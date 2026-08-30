import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { searchKnowledgeBase } from "@/lib/rag/search";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const supabase = await createClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    const body = await request.json();

    const conversationId = body.conversationId;
    const message = body.message;

    if (!conversationId || !message?.trim()) {
      return NextResponse.json(
        {
          error: "conversationId and message are required",
        },
        { status: 400 }
      );
    }

    // Check workspace membership
    const { data: membership } = await supabase
      .from("workspace_members")
      .select("workspace_id")
      .eq("user_id", user.id)
      .limit(1)
      .single();

    if (!membership) {
      return NextResponse.json(
        { error: "Workspace not found" },
        { status: 404 }
      );
    }

    // Make sure conversation belongs to user's workspace
    const { data: conversation } = await supabase
      .from("conversations")
      .select("id, title")
      .eq("id", conversationId)
      .eq("workspace_id", membership.workspace_id)
      .single();

    if (!conversation) {
      return NextResponse.json(
        { error: "Conversation not found" },
        { status: 404 }
      );
    }

    // Save user message
    const { error: userMessageError } = await supabase
  .from("messages")
  .insert({
    workspace_id: membership.workspace_id,
    conversation_id: conversationId,
    role: "user",
    content: message.trim(),
  });

    if (userMessageError) {
      return NextResponse.json(
        { error: userMessageError.message },
        { status: 500 }
      );
    }

    // Get previous messages
    const { data: messages } = await supabase
      .from("messages")
      .select("role, content")
      .eq("conversation_id", conversationId)
      .order("created_at", { ascending: true })
      .limit(30);

    const chatMessages =
      messages?.map((msg) => ({
        role: msg.role,
        content: msg.content,
      })) ?? [];

  const relevantDocuments =
  await searchKnowledgeBase(
    membership.workspace_id,
    message.trim(),
    5
  );

const knowledgeContext =
  relevantDocuments.length > 0
    ? relevantDocuments
        .map(
          (doc: any, index: number) =>
            `SOURCE ${index + 1}: ${doc.title}\n${doc.content}`
        )
        .join("\n\n")
    : "No relevant company knowledge was found.";

    const llmBaseUrl = process.env.LLM_BASE_URL;
    const llmApiKey = process.env.LLM_API_KEY;
    const llmModel = process.env.LLM_MODEL;

    if (!llmBaseUrl || !llmApiKey || !llmModel) {
      return NextResponse.json(
        { error: "LLM configuration is missing" },
        { status: 500 }
      );
    }

    const response = await fetch(
      `${llmBaseUrl}/chat/completions`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${llmApiKey}`,
        },
        body: JSON.stringify({
          model: llmModel,
          messages: [
            {
  role: "system",
  content: `
You are SupportFlow AI, a helpful and professional
customer support assistant.

Use the company knowledge provided below to answer
customer questions.

Rules:
- Use the company knowledge when relevant.
- Do not invent company policies or information.
- If the knowledge base does not contain enough
  information, clearly say that you don't have
  enough information.
- Be concise, friendly, and professional.

COMPANY KNOWLEDGE:

${knowledgeContext}
`,
},
            ...chatMessages,
          ],
          temperature: 0.3,
          stream: true,
        }),
      }
    );

    if (!response.ok) {
      const errorText = await response.text();

      console.error("LLM ERROR:", errorText);

      return NextResponse.json(
        {
          error: "AI service request failed",
          details: errorText,
        },
        { status: 502 }
      );
    }

    if (!response.body) {
      return NextResponse.json(
        { error: "AI returned an empty response" },
        { status: 502 }
      );
    }

    const encoder = new TextEncoder();
    const decoder = new TextDecoder();

    let fullResponse = "";

    const stream = new ReadableStream({
      async start(controller) {
        const reader = response.body!.getReader();

        try {
          let buffer = "";

          while (true) {
            const { done, value } = await reader.read();

            if (done) break;

            buffer += decoder.decode(value, {
              stream: true,
            });

            const lines = buffer.split("\n");

            buffer = lines.pop() || "";

            for (const line of lines) {
              const trimmed = line.trim();

              if (!trimmed.startsWith("data:")) {
                continue;
              }

              const data = trimmed.slice(5).trim();

              if (data === "[DONE]") {
                continue;
              }

              try {
                const json = JSON.parse(data);

                const content =
                  json.choices?.[0]?.delta?.content;

                if (content) {
                  fullResponse += content;

                  controller.enqueue(
                    encoder.encode(content)
                  );
                }
              } catch {
                // Ignore malformed streaming chunks
              }
            }
          }

          // Save AI response after streaming finishes
          if (fullResponse.trim()) {
  const { error: assistantMessageError } = await supabase
  .from("messages")
  .insert({
    workspace_id: membership.workspace_id,
    conversation_id: conversationId,
    role: "assistant",
    content: fullResponse,
  });

if (assistantMessageError) {
  console.error(
    "ASSISTANT MESSAGE ERROR:",
    assistantMessageError
  );
}
}

          // Update conversation timestamp
          await supabase
            .from("conversations")
            .update({
              updated_at: new Date().toISOString(),
            })
            .eq("id", conversationId);

          controller.close();
        } catch (error) {
          console.error("STREAM ERROR:", error);
          controller.error(error);
        } finally {
          reader.releaseLock();
        }
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
      },
    });
  } catch (error) {
    console.error("CHAT ERROR:", error);

    return NextResponse.json(
      { error: "Something went wrong" },
      { status: 500 }
    );
  }
}