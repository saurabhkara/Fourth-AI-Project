# Day 04 – LLM Streaming with Server-Sent Events (SSE)

## Overview

On Day 4 of learning Generative AI with JavaScript, I built a small project to understand how Large Language Models (LLMs) generate responses incrementally and how to stream those responses from a Node.js backend to a frontend using **Server-Sent Events (SSE)**.

In my previous projects, I learned how to communicate with an LLM, manage conversation history, and use system prompts to guide its responses.

In this project, I focused on a different question:

**Instead of waiting for the complete LLM response, how can we receive and display the response while the LLM is still generating it?**

To understand this, I implemented:
- LLM response streaming using the Groq API.
- Async Generator Functions in JavaScript.
- `yield` and `for await...of`.
- Server-Sent Events using Express.js.
- Streaming data from the backend to the client.
- Understanding how a frontend can consume streaming responses.

---

## 1. What is LLM Streaming?

Normally, when we send a question to an LLM, the API generates a response and returns the complete response after generation finishes.

For example:

**User:** What is JavaScript?

**Traditional API response:**

The client waits until the LLM generates the complete answer.

```text
JavaScript is a programming language used
to build interactive web applications...
```

The user receives the entire response at once.

With streaming, the LLM response is delivered incrementally as it becomes available.

```text
Chunk 1: JavaScript
Chunk 2: is
Chunk 3: a
Chunk 4: programming
Chunk 5: language
```

The frontend can display these chunks immediately without waiting for the entire response.

### Why do we need streaming?

- Improves perceived response time.
- Provides a better chatbot experience.
- Allows users to see responses while they are being generated.
- Avoids waiting for the complete response before displaying anything.

---

## 2. How Does an LLM Generate Tokens?

An LLM generates text incrementally through a process called **inference**.

When we send a prompt to an LLM, it processes the input and predicts what token should come next.

A simplified example:

```text
Input: Explain JavaScript

Step 1: JavaScript
Step 2: JavaScript is
Step 3: JavaScript is a
Step 4: JavaScript is a programming
Step 5: JavaScript is a programming language
```

The model repeatedly predicts the next token based on the input and the tokens generated so far.

This process continues until the model reaches a stopping condition or a configured output limit.

### What is a token?

A token is a small unit of text that an LLM processes and generates.

A token can represent:
- A complete word.
- Part of a word.
- Punctuation.
- Other text fragments.

For example, the word `JavaScript` might be represented as one token or multiple tokens, depending on the tokenizer.

**Important:** LLMs generate tokens incrementally, but the API does not necessarily deliver exactly one token per streaming chunk. A chunk can contain one or multiple tokens, and some chunks can contain metadata instead of text.

---

## 3. What is Server-Sent Events (SSE)?

Server-Sent Events is a web technology that allows a server to send data continuously to a client over a single HTTP connection.

Normally, an HTTP request follows this pattern:

```text
Client ---- Request ----> Server

Client <--- Complete Response --- Server

Connection Ends
```

With SSE:

```text
Client ---- Request ----> Server

Client <--- Event 1 -------- Server
Client <--- Event 2 -------- Server
Client <--- Event 3 -------- Server
Client <--- Event 4 -------- Server

Connection Remains Open
```

The server can continuously send events without requiring the client to make a new request for every piece of data.

### Important SSE headers

```javascript
res.setHeader("Content-Type", "text/event-stream");
res.setHeader("Cache-Control", "no-cache");
res.setHeader("Connection", "keep-alive");
```

Explanation:

| Header | Purpose |
|---|---|
| Content-Type | Tells the client that the response is an SSE stream. |
| Cache-Control | Prevents caching of the response. |
| Connection | Requests a persistent HTTP connection. |

### SSE message format

SSE messages follow a specific format.

```text
data: Hello

data: How are you?

data: Welcome to streaming

```

Notice the two newline characters (`\n\n`) after every event.

They indicate the end of an individual SSE event.

In JavaScript:

```javascript
res.write("data: Hello\n\n");
```

Here:
- `data:` identifies the event data.
- `Hello` is the message.
- `\n\n` terminates the event.

---

## 4. What is an Async Generator Function?

One of the important JavaScript concepts I learned in this project is the Async Generator Function.

A normal asynchronous function uses `async` and returns a Promise.

```javascript
async function getData() {
    return "Hello";
}
```

An Async Generator Function uses `async function*`.

```javascript
async function* getData() {
    yield "Hello";
    yield "How are you?";
    yield "Welcome";
}
```

The `*` makes it a generator function, while `async` allows it to work with asynchronous operations.

### What is yield?

The `yield` keyword produces a value and pauses the generator's execution.

For example:

```javascript
async function* getData() {
    yield "Hello";
    yield "World";
}
```

Each time the consumer requests the next value, the generator continues until the next `yield`.

Unlike `return`, which finishes the function, `yield` allows us to produce multiple values over time.

### What is for await...of?

We use `for await...of` to consume values from an asynchronous iterable.

```javascript
for await (const item of getData()) {
    console.log(item);
}
```

Output:

```text
Hello
World
```

In this project, I used `yield` to pass each generated text chunk from the LLM API to my Express.js backend.

---

## 5. Integrating LLM Streaming with Node.js

I used the OpenAI JavaScript SDK with Groq's OpenAI-compatible API.

### Step 1: Initialize the client

```javascript
import OpenAI from "openai";
import dotenv from "dotenv";

dotenv.config({ quiet: true });

const client = new OpenAI({
    apiKey: process.env.GROQ_API_KEY,
    baseURL: "https://api.groq.com/openai/v1",
});
```

Here:
- `OpenAI` is the JavaScript SDK.
- `apiKey` authenticates requests with Groq.
- `baseURL` points to Groq's API endpoint.

### Step 2: Enable streaming

```javascript
const response = await client.chat.completions.create({
    messages: [
        {
            role: "system",
            content: "Explain everything in more than 50 words and less than 200 words"
        },
        {
            role: "user",
            content: question
        }
    ],
    model: "openai/gpt-oss-20b",
    stream: true
});
```

The important property here is:

```javascript
stream: true
```

When streaming is enabled, the API returns an asynchronous stream of response chunks instead of waiting to return the complete response.

### Step 3: Read the streaming chunks

```javascript
for await (const chunk of response) {

    const content = chunk.choices[0]?.delta?.content;

    if (content) {
        yield content;
    }
}
```

Here is what happens:

1. `for await...of` consumes the incoming API chunks.
2. `chunk.choices[0]` accesses the first generated choice.
3. `delta.content` extracts the newly generated text.
4. `yield` passes that text to the caller.

I used optional chaining because some chunks might not contain a `choices` array or generated text.

### Step 4: Complete Async Generator Function

```javascript
async function* chat(question) {

    const systemPrompt = {
        role: "system",
        content: "Explain everything in more than 50 words and less than 200 words"
    };

    const userQuestionMessage = {
        role: "user",
        content: question
    };

    const response = await client.chat.completions.create({
        messages: [systemPrompt, userQuestionMessage],
        model: "openai/gpt-oss-20b",
        stream: true
    });

    for await (const chunk of response) {

        const content = chunk.choices[0]?.delta?.content;

        if (content) {
            yield content;
        }
    }
}

export default chat;
```

This function acts as a bridge between the LLM API and my Express.js backend.

Instead of exposing the complete API response object, it yields only the generated text.

---

## 6. Integrating SSE with Express.js

After creating the Async Generator Function, I integrated it with an Express.js API endpoint.

The purpose of this endpoint is to:
1. Receive the user's question.
2. Call the LLM streaming function.
3. Receive generated chunks one by one.
4. Send each chunk to the client using SSE.

### Express.js implementation

```javascript
import express from "express";
import chat from "./chat.js";

const app = express();

app.get("/chat", async (req, res) => {

    const question = req.query.question;

    if (!question) {
        return res.status(400).send("Question is required");
    }

    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");

    console.log("Question==>", question);

    try {

        for await (const chunk of chat(question)) {

            res.write(
                `data: ${JSON.stringify({ content: chunk })}\n\n`
            );

        }

        res.write("data: [DONE]\n\n");
        res.end();

    } catch (error) {

        console.error(error);

        if (!res.destroyed && !res.writableEnded) {
            res.write(
                `event: error\ndata: ${JSON.stringify({ message: "Something went wrong" })}\n\n`
            );

            res.end();
        }
    }
});

app.listen(3000, () => {
    console.log("Server is running on port 3000");
});
```

### Understanding res.write() and res.end()

These two methods are particularly important in streaming.

**res.write()**

```javascript
res.write(`data: ${JSON.stringify({ content: chunk })}\n\n`);
```

Sends data to the client without closing the HTTP connection.

We can call it multiple times to send multiple events.

**res.end()**

```javascript
res.end();
```

Finishes the HTTP response and closes the connection.

In this project, I call `res.end()` after all LLM chunks have been delivered.

---

## 7. How Does the Frontend Consume SSE?

The backend sends events, but the frontend also needs a way to receive and display them.

JavaScript provides a built-in API called `EventSource`.

It allows the browser to establish an SSE connection with the backend.

### Frontend implementation

```javascript
const eventSource = new EventSource(
    "http://localhost:3000/chat?question=What is JavaScript?"
);

eventSource.onmessage = (event) => {

    if (event.data === "[DONE]") {
        eventSource.close();
        return;
    }

    const response = JSON.parse(event.data);

    console.log(response.content);

};

eventSource.onerror = (error) => {

    console.error("SSE Error:", error);

    eventSource.close();

};
```

### How does EventSource work?

| Property / Method | Purpose |
|---|---|
| `new EventSource()` | Establishes an SSE connection. |
| `onmessage` | Receives incoming SSE messages. |
| `event.data` | Contains the received event data. |
| `onerror` | Handles connection errors. |
| `close()` | Closes the SSE connection. |

The frontend receives each event as it arrives and can append the content to the chatbot interface.

**Important:** The browser's native EventSource API uses GET requests and does not support custom request headers or POST request bodies. For POST-based streaming, the Fetch API with a readable response stream is another option.

---

## 8. Complete Project Architecture

The complete flow of this project looks like this:

```text
                 FRONTEND
                     |
                     |
              User enters question
                     |
                     |
                     v
              Express.js API
                /chat route
                     |
                     |
                     v
             Async Generator
                chat()
                     |
                     |
                     v
                Groq API
                     |
                     |
              LLM Inference
                     |
                     |
                     v
           Generates tokens internally
                     |
                     |
                     v
           API sends streaming chunks
                     |
                     |
                     v
             for await...of
                     |
                     |
                     v
                  yield
                     |
                     |
                     v
             Express res.write()
                     |
                     |
                     v
               SSE Events
                     |
                     |
                     v
            Frontend EventSource
                     |
                     |
                     v
             Display response
             incrementally
```

### Complete data flow

1. The user enters a question in the frontend.
2. The frontend establishes an SSE connection with the Express.js backend.
3. Express.js receives the question through `req.query.question`.
4. Express calls the `chat()` Async Generator Function.
5. The generator sends the prompt to the Groq API.
6. The LLM performs inference and generates output incrementally.
7. The API sends streaming chunks to the Node.js application.
8. The Async Generator extracts the generated text and yields it.
9. Express receives each yielded value using `for await...of`.
10. Express sends each chunk to the frontend using `res.write()`.
11. The frontend receives each SSE event and updates the chatbot response.
12. Once generation finishes, the backend sends a completion event and closes the connection.

---

## 9. Important JavaScript Concepts Learned

| Concept | What I learned |
|---|---|
| `async function*` | How to create asynchronous generator functions. |
| `yield` | How to produce values incrementally. |
| `for await...of` | How to consume asynchronous iterables. |
| `res.write()` | How to send multiple pieces of data over one HTTP response. |
| `res.end()` | How to finish an HTTP response. |
| `EventSource` | How the browser consumes SSE events. |
| `JSON.stringify()` | How to convert JavaScript objects into JSON strings. |
| Optional chaining (`?.`) | How to safely access nested object properties. |
| `setInterval()` | How to simulate periodic server-side events. |
| `try...catch` | How to handle errors during asynchronous streaming. |

---

## 10. SSE vs Traditional HTTP Response

| Feature | Traditional HTTP | Server-Sent Events |
|---|---|---|
| Response delivery | Complete response | Incremental events |
| Connection | Usually ends after response | Remains open during streaming |
| Direction | Request and response | Server to client after connection |
| Multiple updates | Requires additional requests | Same connection |
| Common use cases | APIs, CRUD operations | Live notifications, AI streaming |

SSE is a one-way communication mechanism from the server to the client.

If we need two-way real-time communication, WebSockets are another technology to explore.

---

## 11. What I Understood from This Project

Before building this project, I understood how to send a prompt to an LLM and receive its response.

Now I understand that receiving an LLM response does not always mean waiting for the entire response to finish.

The LLM generates output incrementally, the API provides streaming chunks, and JavaScript allows us to process those chunks asynchronously.

Using Async Generator Functions, I can extract and yield individual pieces of generated content. Using Express.js and Server-Sent Events, I can send those pieces to a frontend without waiting for the complete response.

This helped me understand how AI chatbot applications provide a real-time streaming experience.

---



<video controls src="Screen Recording 2026-12-09 at 8.03.07 AM.mov" title="Title"></video>


