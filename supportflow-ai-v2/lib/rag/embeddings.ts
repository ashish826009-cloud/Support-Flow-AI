import { InferenceClient } from "@huggingface/inference";

const MODEL =
  process.env.HF_EMBEDDING_MODEL ||
  "sentence-transformers/all-MiniLM-L6-v2";

export async function createEmbedding(
  text: string
): Promise<number[]> {
  const apiKey = process.env.HF_API_KEY;

  if (!apiKey) {
    throw new Error("HF_API_KEY is missing");
  }

  const client = new InferenceClient(apiKey);

  const result = await client.featureExtraction({
    model: MODEL,
    inputs: text,
    provider: "hf-inference",
  });

  if (!Array.isArray(result)) {
    throw new Error(
      "Invalid embedding response from Hugging Face"
    );
  }

  if (
    result.length > 0 &&
    Array.isArray(result[0])
  ) {
    return result[0] as number[];
  }

  return result as number[];
}