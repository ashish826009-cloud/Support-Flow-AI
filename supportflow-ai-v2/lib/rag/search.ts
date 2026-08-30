import { createClient } from "@/lib/supabase/server";
import { createEmbedding } from "./embeddings";

export async function searchKnowledgeBase(
  workspaceId: string,
  query: string,
  matchCount = 5
) {
  const supabase = await createClient();

  const embedding = await createEmbedding(query);

  const { data, error } =
    await supabase.rpc(
      "match_knowledge_documents",
      {
        query_embedding: embedding,
        match_workspace_id: workspaceId,
        match_count: matchCount,
      }
    );

  if (error) {
    console.error(
      "Knowledge search error:",
      error
    );

    return [];
  }

  return data ?? [];
}