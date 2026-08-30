import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createEmbedding } from "@/lib/rag/embeddings";
import { splitIntoChunks } from "@/lib/rag/chunk";

export const runtime = "nodejs";

export async function POST(
  request: Request
) {
  try {
    const supabase = await createClient();

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    const body = await request.json();

    const title = body.title;
    const content = body.content;

    if (!title || !content?.trim()) {
      return NextResponse.json(
        {
          error:
            "title and content are required",
        },
        { status: 400 }
      );
    }

    const { data: membership } =
      await supabase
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

    const chunks = splitIntoChunks(
      content
    );

    if (chunks.length === 0) {
      return NextResponse.json(
        { error: "No usable content found" },
        { status: 400 }
      );
    }

    const documents = [];

    for (const chunk of chunks) {
      const embedding =
        await createEmbedding(chunk);

      documents.push({
        workspace_id:
          membership.workspace_id,
        title,
        content: chunk,
        embedding,
      });
    }

    const { data, error } =
      await supabase
        .from("knowledge_documents")
        .insert(documents)
        .select(
          "id, workspace_id, title, content, created_at"
        );

    if (error) {
      console.error(
        "Knowledge insert error:",
        error
      );

      return NextResponse.json(
        { error: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      documentCount: data?.length ?? 0,
      documents: data ?? [],
    });
  } catch (error) {
    console.error(
      "KNOWLEDGE ERROR:",
      error
    );

    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Something went wrong",
      },
      { status: 500 }
    );
  }
}