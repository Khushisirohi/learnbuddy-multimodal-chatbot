"use client";

import { FormEvent, useState } from "react";

type Message = {
  role: "user" | "assistant";
  content: string;
};

export default function Home() {
  const [userMessage, setUserMessage] = useState("");
  const [image, setImage] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [answer, setAnswer] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // ==========================================
  // HANDLE IMAGE UPLOAD
  // ==========================================

  function handleImageChange(
    event: React.ChangeEvent<HTMLInputElement>
  ) {
    const file = event.target.files?.[0];

    if (!file) {
      setImage(null);
      return;
    }

    // Make sure the selected file is an image
    if (!file.type.startsWith("image/")) {
      setError("Please upload an image file. 😊");
      setImage(null);
      return;
    }

    // Optional size limit: 5 MB
    if (file.size > 5 * 1024 * 1024) {
      setError("Please upload an image smaller than 5 MB. 😊");
      setImage(null);
      return;
    }

    const reader = new FileReader();

    reader.onloadend = () => {
      setImage(reader.result as string);
    };

    reader.readAsDataURL(file);

    setError("");
  }

  // ==========================================
  // REMOVE IMAGE
  // ==========================================

  function removeImage() {
    setImage(null);
  }

  // ==========================================
  // CLEAN AI RESPONSE
  // ==========================================

  function cleanAnswer(text: string) {
    return text
      .replace(/<think>[\s\S]*?<\/think>/gi, "")
      .replace(/<thinking>[\s\S]*?<\/thinking>/gi, "")
      .trim();
  }

  // ==========================================
  // ASK LEARNBUDDY
  // ==========================================

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    // User must provide either text or image
    if (!userMessage.trim() && !image) {
      setError(
        "Please type a question or upload an image. 😊"
      );
      return;
    }

    setLoading(true);
    setError("");
    setAnswer("");

    try {
      // ========================================
      // SEND REQUEST TO API
      // ========================================

      const response = await fetch("/api/chat", {
        method: "POST",

        headers: {
          "Content-Type": "application/json",
        },

        body: JSON.stringify({
          userMessage:
            userMessage.trim() ||
            "Please explain what you see in this image.",

          image,

          messages,
        }),
      });

      // ========================================
      // HANDLE API ERROR
      // ========================================

      if (!response.ok) {
        const errorText = await response.text();

        console.error("API ERROR:", errorText);

        throw new Error(
          errorText ||
            "Something went wrong with LearnBuddy."
        );
      }

      // ========================================
      // CHECK RESPONSE STREAM
      // ========================================

      if (!response.body) {
        throw new Error(
          "No response received from LearnBuddy."
        );
      }

      // ========================================
      // READ STREAM
      // ========================================

      const reader =
        response.body.getReader();

      const decoder =
        new TextDecoder();

      let completeAnswer = "";

      while (true) {
        const { value, done } =
          await reader.read();

        if (done) {
          break;
        }

        const text =
          decoder.decode(value, {
            stream: true,
          });

        completeAnswer += text;

        // Remove accidental reasoning tags
        const cleaned =
          cleanAnswer(completeAnswer);

        setAnswer(cleaned);
      }

      // Decode anything remaining in the stream
      completeAnswer += decoder.decode();

      const finalAnswer =
        cleanAnswer(completeAnswer);

      setAnswer(finalAnswer);

      // ========================================
      // SAVE CHAT LOCALLY
      // ========================================

      setMessages((previous) => [
        ...previous,

        {
          role: "user",
          content:
            userMessage.trim() ||
            "🖼️ Asked about an uploaded image",
        },

        {
          role: "assistant",
          content: finalAnswer,
        },
      ]);

      // ========================================
      // CLEAR INPUT
      // ========================================

      setUserMessage("");
      setImage(null);

      // Reset file input
      const fileInput =
        document.getElementById(
          "image"
        ) as HTMLInputElement | null;

      if (fileInput) {
        fileInput.value = "";
      }
    } catch (error) {
      console.error(
        "FRONTEND ERROR:",
        error
      );

      setError(
        error instanceof Error
          ? error.message
          : "Something went wrong. Please try again. 🌟"
      );
    } finally {
      setLoading(false);
    }
  }

  // ==========================================
  // UI
  // ==========================================

  return (
    <main className="page">
      <div className="card">

        {/* HEADER */}

        <div className="header">
          <div className="logo">
            🧠✨
          </div>

          <h1>LearnBuddy</h1>

          <p>
            Ask me anything and let's
            learn it together! 🌈
          </p>
        </div>

        {/* CHAT HISTORY */}

        {messages.length > 0 && (
          <div className="chatHistory">
            {messages.map(
              (message, index) => (
                <div
                  key={index}
                  className={
                    message.role === "user"
                      ? "userMessage"
                      : "assistantMessage"
                  }
                >
                  <strong>
                    {message.role === "user"
                      ? "You 🧑‍🎓"
                      : "LearnBuddy 🧠"}
                  </strong>

                  <p>
                    {message.content}
                  </p>
                </div>
              )
            )}
          </div>
        )}

        {/* QUESTION FORM */}

        <form onSubmit={handleSubmit}>

          {/* QUESTION */}

          <label htmlFor="question">
            ❓ What do you want to know?
          </label>

          <textarea
            id="question"
            placeholder="Ask me a question..."
            value={userMessage}
            onChange={(event) =>
              setUserMessage(
                event.target.value
              )
            }
            rows={4}
            disabled={loading}
          />

          {/* IMAGE UPLOAD */}

          <label htmlFor="image">
            🖼️ Want to show me something?
          </label>

          <input
            id="image"
            type="file"
            accept="image/*"
            onChange={handleImageChange}
            disabled={loading}
          />

          {/* IMAGE PREVIEW */}

          {image && (
            <div
              style={{
                marginTop: "12px",
                position: "relative",
              }}
            >
              <img
                src={image}
                alt="Uploaded image"
                style={{
                  maxWidth: "100%",
                  maxHeight: "300px",
                  borderRadius: "12px",
                  display: "block",
                }}
              />

              <button
                type="button"
                onClick={removeImage}
                disabled={loading}
                style={{
                  marginTop: "8px",
                }}
              >
                Remove image ❌
              </button>
            </div>
          )}

          {/* SUBMIT */}

          <button
            type="submit"
            disabled={loading}
          >
            {loading
              ? "Thinking... 🤔"
              : "Ask LearnBuddy ✨"}
          </button>
        </form>

        {/* ERROR */}

        {error && (
          <div className="error">
            {error}
          </div>
        )}

        {/* ANSWER */}

        {answer && (
          <section className="answer">
            <h2>
              🌟 LearnBuddy says...
            </h2>

            <div className="answerText">
              {answer}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}