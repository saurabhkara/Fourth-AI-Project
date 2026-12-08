import openAi from "openai";
import dotenv from "dotenv";

dotenv.config({ quiet: true });
const GROQ_API_KEY = process.env.GROQ_API_KEY;

const client = new openAi({
  apiKey: GROQ_API_KEY,
  baseURL: "https://api.groq.com/openai/v1",
});

async function* chat(question) {
  const systemPrompt = {
    role: "system",
    content: "Explain everything more than 50 words and less than 200 words",
  };
  const userQuestionMessage = { role: "user", content: question };
  const response = await client.chat.completions.create({
    messages: [systemPrompt, userQuestionMessage],
    model: "openai/gpt-oss-20b",
    stream: true,
  });

  for await (const chunk of response) {
    // process.stdout.write(chunk.choices[0].delta.content || "");
    const content = chunk.choices[0]?.delta?.content;

    if (content) {
      yield content;
    }
  }
}

export default chat;
