"use client";

import { useState } from "react";

export default function KnowledgePage() {
  const [file, setFile] =
    useState<File | null>(null);

  const [loading, setLoading] =
    useState(false);

  const [message, setMessage] =
    useState("");

  const [error, setError] =
    useState("");

  async function handleUpload() {
    if (!file) {
      setError("Please select a PDF.");
      return;
    }

    setLoading(true);
    setError("");
    setMessage("");

    try {
      const formData = new FormData();

      formData.append("file", file);

      const response = await fetch(
        "/api/knowledge/pdf",
        {
          method: "POST",
          body: formData,
        }
      );

      const data =
        await response.json();

      if (!response.ok) {
        throw new Error(
          data.error ||
            "Failed to upload PDF"
        );
      }

      setMessage(
        `${data.fileName} uploaded successfully. ${data.chunksCreated} chunks created.`
      );

      setFile(null);

      const input =
        document.getElementById(
          "pdf-upload"
        ) as HTMLInputElement | null;

      if (input) {
        input.value = "";
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong"
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen p-8">
      <div className="mx-auto max-w-3xl">
        <h1 className="text-3xl font-bold">
          Knowledge Base
        </h1>

        <p className="mt-2 text-gray-500">
          Upload company documents to teach
          SupportFlow AI.
        </p>

        <div className="mt-8 rounded-xl border p-6">
          <h2 className="text-xl font-semibold">
            Upload PDF
          </h2>

          <p className="mt-2 text-sm text-gray-500">
            Maximum file size: 10 MB
          </p>

          <input
            id="pdf-upload"
            type="file"
            accept="application/pdf"
            className="mt-6 block w-full"
            onChange={(event) => {
              const selectedFile =
                event.target.files?.[0];

              setFile(
                selectedFile || null
              );

              setError("");
              setMessage("");
            }}
          />

          {file && (
            <div className="mt-4 rounded-lg bg-gray-100 p-3">
              <p className="font-medium">
                {file.name}
              </p>

              <p className="text-sm text-gray-500">
                {(
                  file.size /
                  1024 /
                  1024
                ).toFixed(2)}{" "}
                MB
              </p>
            </div>
          )}

          <button
            onClick={handleUpload}
            disabled={
              !file || loading
            }
            className="mt-6 rounded-lg bg-black px-5 py-2 text-white disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loading
              ? "Processing..."
              : "Upload PDF"}
          </button>

          {message && (
            <div className="mt-4 rounded-lg border border-green-300 bg-green-50 p-4 text-green-700">
              {message}
            </div>
          )}

          {error && (
            <div className="mt-4 rounded-lg border border-red-300 bg-red-50 p-4 text-red-700">
              {error}
            </div>
          )}
        </div>
      </div>
    </main>
  );
}