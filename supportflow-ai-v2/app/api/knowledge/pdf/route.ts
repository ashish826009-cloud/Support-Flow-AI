import { NextResponse } from "next/server";
import { PDFParse } from "pdf-parse";

import { createClient } from "@/lib/supabase/server";
import { createEmbedding } from "@/lib/rag/embeddings";
import { splitIntoChunks } from "@/lib/rag/chunk";

export const runtime = "nodejs";

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB

export async function POST(request: Request) {
  try {
    // -----------------------------------------
    // 1. Create Supabase client
    // -----------------------------------------

    const supabase = await createClient();

    // -----------------------------------------
    // 2. Check logged-in user
    // -----------------------------------------

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        {
          error: "Unauthorized",
        },
        {
          status: 401,
        }
      );
    }

    // -----------------------------------------
    // 3. Get user's workspace
    // -----------------------------------------

    const { data: membership, error: membershipError } =
      await supabase
        .from("workspace_members")
        .select("workspace_id")
        .eq("user_id", user.id)
        .limit(1)
        .single();

    if (membershipError || !membership) {
      return NextResponse.json(
        {
          error: "Workspace not found",
        },
        {
          status: 404,
        }
      );
    }

    // -----------------------------------------
    // 4. Read multipart/form-data
    // -----------------------------------------

    const formData = await request.formData();

    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json(
        {
          error: "PDF file is required",
        },
        {
          status: 400,
        }
      );
    }

    // -----------------------------------------
    // 5. Validate file type
    // -----------------------------------------

    if (file.type !== "application/pdf") {
      return NextResponse.json(
        {
          error: "Only PDF files are supported",
        },
        {
          status: 400,
        }
      );
    }

    // -----------------------------------------
    // 6. Validate file size
    // -----------------------------------------

    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        {
          error: "PDF must be smaller than 10 MB",
        },
        {
          status: 400,
        }
      );
    }

    // -----------------------------------------
    // 7. Convert File → Buffer
    // -----------------------------------------

    const arrayBuffer = await file.arrayBuffer();

    const buffer = Buffer.from(arrayBuffer);

    // -----------------------------------------
    // 8. Extract PDF text
    // -----------------------------------------

    const parser = new PDFParse({
      data: buffer,
    });

    const result = await parser.getText();

    await parser.destroy();

    const extractedText = result.text?.trim();

    if (!extractedText) {
      return NextResponse.json(
        {
          error:
            "Could not extract text from this PDF. It may be scanned or image-only.",
        },
        {
          status: 400,
        }
      );
    }

    // -----------------------------------------
    // 9. Create chunks
    // -----------------------------------------

    const chunks = splitIntoChunks(
      extractedText,
      1000,
      200
    );

    if (chunks.length === 0) {
      return NextResponse.json(
        {
          error: "No usable text found in PDF",
        },
        {
          status: 400,
        }
      );
    }

    // -----------------------------------------
    // 10. Generate embeddings
    // -----------------------------------------

    const documents = [];

    for (let i = 0; i < chunks.length; i++) {
      const chunk = chunks[i];

      const embedding =
        await createEmbedding(chunk);

      documents.push({
        workspace_id:
          membership.workspace_id,

        title: file.name,

        content: chunk,

        embedding,
      });
    }

    // -----------------------------------------
    // 11. Store chunks in Supabase
    // -----------------------------------------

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
        {
          error: error.message,
        },
        {
          status: 500,
        }
      );
    }

    // -----------------------------------------
    // 12. Return success
    // -----------------------------------------

    return NextResponse.json({
      success: true,

      fileName: file.name,

      fileSize: file.size,

      chunksCreated: data?.length ?? 0,

      message:
        "PDF uploaded and indexed successfully.",
    });
  } catch (error) {
    console.error(
      "PDF KNOWLEDGE ERROR:",
      error
    );

    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to process PDF",
      },
      {
        status: 500,
      }
    );
  }
}