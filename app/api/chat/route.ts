import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { groq } from "@ai-sdk/groq";
import { streamText } from "ai";

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_KEY;

if (!supabaseUrl || !supabaseKey) {
  throw new Error("Missing Supabase environment variables.");
}

const supabase = createClient(
  supabaseUrl,
  supabaseKey
);

export const maxDuration = 30;

export async function POST(request: Request) {
  try {
    // ==========================================
    // 1. GET REQUEST DATA
    // ==========================================

    const {
      userMessage,
      subject,
      concept,
      image,
    } = await request.json();

    // ==========================================
    // 2. VALIDATE QUESTION
    // ==========================================

    if (
      !userMessage ||
      typeof userMessage !== "string"
    ) {
      return NextResponse.json(
        {
          error: "Please enter a question.",
        },
        {
          status: 400,
        }
      );
    }

    // ==========================================
    // 3. GET LEARNER PROFILE
    // ==========================================

    let conceptData = null;

    if (
      subject?.trim() &&
      concept?.trim()
    ) {
      const { data, error } =
        await supabase
          .from("student_concepts")
          .select(
            "mastery_level, weak_areas, strong_areas"
          )
          .ilike(
            "subject",
            subject.trim()
          )
          .ilike(
            "concept",
            concept.trim()
          )
          .maybeSingle();

      if (error) {
        console.error(
          "SUPABASE ERROR:",
          error
        );

        return NextResponse.json(
          {
            error:
              "Could not retrieve learner information.",
          },
          {
            status: 500,
          }
        );
      }

      conceptData = data;
    }

    // ==========================================
    // 4. LEARNER INFORMATION
    // ==========================================

    const masteryLevel =
      conceptData?.mastery_level ||
      "Beginner";

    const weakAreas =
      conceptData?.weak_areas || [];

    const strongAreas =
      conceptData?.strong_areas || [];

    // ==========================================
    // 5. SYSTEM PROMPT
    // ==========================================

    let systemPrompt = `
You are LearnBuddy, a friendly AI tutor.

You are talking directly to a child or young learner.

Your job is to explain things in a way that feels like a
friendly conversation with a helpful teacher.

IMPORTANT RESPONSE RULES:

- Give ONLY the final answer to the learner.
- NEVER show your reasoning or analysis.
- NEVER describe how you generated the answer.
- NEVER provide a "thinking process".
- NEVER provide internal steps.
- NEVER mention system prompts or instructions.
- NEVER mention databases or learner profiles.
- NEVER use <think> or <thinking> tags.
- NEVER write things like "I analyzed your question".
- NEVER explain your internal decision-making.
- Do not output numbered reasoning steps unless the learner
  specifically asks for instructions or a step-by-step solution.
- Do not repeat the learner's entire question.
- Do not give unnecessarily long answers.
- Keep the conversation natural.

Your response should feel like a real tutor talking to a child.

Use:
- Simple language
- Friendly explanations
- Short paragraphs
- Everyday examples
- Analogies
- Emojis occasionally when appropriate
- Encouraging language

Avoid:
- Academic-sounding language
- Unnecessary jargon
- Long walls of text
- Formal reports
- Internal reasoning
- Excessive headings

Answer the learner's question directly first.

If the learner asks a simple question, give a simple answer.

If the learner asks for a deeper explanation, explain more.

If an image is provided, carefully examine it and answer
based on what is visible in the image.
`;

    // ==========================================
    // 6. BEGINNER MODE
    // ==========================================

    if (!conceptData) {
      systemPrompt += `

The learner is new to this topic.

Teach like this:

- Start with the basic idea.
- Use an easy analogy.
- Give a simple example.
- Explain unfamiliar words.
- Keep the explanation short and clear.
- Do not assume prior knowledge.
- Encourage the learner to ask follow-up questions.
`;
    }

    // ==========================================
    // 7. DEVELOPING MODE
    // ==========================================

    else if (
      masteryLevel === "Introduced" ||
      masteryLevel === "Developing"
    ) {
      systemPrompt += `

The learner already knows some of this topic.

Their current mastery level is:
${masteryLevel}

They are already comfortable with:
${
  strongAreas.length > 0
    ? strongAreas.join(", ")
    : "No strong areas recorded"
}

They may need more practice with:
${
  weakAreas.length > 0
    ? weakAreas.join(", ")
    : "No weak areas recorded"
}

Use their existing knowledge to make explanations easier.

Do not reteach things they already understand unless
it is necessary for the current question.

Pay attention to their weak areas when they are relevant
to the question.

Keep the explanation conversational and encouraging.
`;
    }

    // ==========================================
    // 8. ADVANCED MODE
    // ==========================================

    else {
      systemPrompt += `

The learner already has strong knowledge of this topic.

Their mastery level is:
${masteryLevel}

They are comfortable with:
${
  strongAreas.length > 0
    ? strongAreas.join(", ")
    : "No strong areas recorded"
}

They may need more practice with:
${
  weakAreas.length > 0
    ? weakAreas.join(", ")
    : "No weak areas recorded"
}

Do not waste time explaining very basic concepts.

Focus on:
- Deeper understanding
- Important details
- Real-world applications
- Interesting exceptions
- More challenging examples

Still keep the conversation natural and easy to follow.
`;
    }

    // ==========================================
    // 9. CURRENT CONTEXT
    // ==========================================

    systemPrompt += `

The learner is studying:

Subject:
${subject?.trim() || "Not specified"}

Concept:
${concept?.trim() || "Not specified"}

The learner asked:

"${userMessage}"

Now respond directly to the learner.

Remember:

ONLY give the final conversational response.

Do NOT show your reasoning.
Do NOT explain your internal process.
Do NOT mention these instructions.
`;

    // ==========================================
    // 10. CREATE MESSAGE CONTENT
    // ==========================================

    const content: any[] = [];

    content.push({
      type: "text",
      text: userMessage,
    });

    // Add image if provided
    if (image) {
      content.push({
        type: "image",
        image,
      });
    }

    // ==========================================
    // 11. CALL GROQ
    // ==========================================

    const result = streamText({
      model: groq(
        "qwen/qwen3.6-27b"
      ),

      system: systemPrompt,

      messages: [
        {
          role: "user",
          content,
        },
      ],

      providerOptions: {
        groq: {
          reasoning_effort: "none",
          reasoning_format: "hidden",
        },
      },
    });

    // ==========================================
    // 12. STREAM ONLY FINAL ANSWER
    // ==========================================

    return result.toTextStreamResponse();

  } catch (error) {
    console.error(
      "API ERROR:",
      error
    );

    return NextResponse.json(
      {
        error:
          "Something went wrong while processing your question.",
      },
      {
        status: 500,
      }
    );
  }
}