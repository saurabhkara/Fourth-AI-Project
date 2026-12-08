import express from "express";
// import readline from 'readline';
import chat from "./stream.js";

//For Taking input from terminal
// const r1 = readline.createInterface({
//     input: process.stdin,
//     output: process.stdout,
// })

const app = express();

app.get("/stream", (req, res) => {
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");

  let count = 0;
  const interval = setInterval(() => {
    count++;
    if (count === 10) {
      clearInterval(interval);
      res.write("Data==> " + "END" + "\n\n");
      res.end();
      return;
    }
    res.write(`data: ${count}\n\n`);

    res.on("close", () => {
      clearInterval(interval);
      res.end();
      console.log("Client disconnected");
    });
  }, 1000);
});

app.get("/chat", async (req, res) => {
  const question = req.query.question;
  if (!question) {
    return res.status(400).send("Question is required");
  }
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");

  console.log("Question==>", question);

  for await (const chunk of chat(question)) {
    // const content = chunk.choices[0].delta.content || "";

    // res.write(`data: ${JSON.stringify({ content })}\n\n`);
    res.write( chunk);
  }

  res.end();
});

function main() {
  app.listen(3000, () => {
    console.log("Server is running on 3000 port");
  });
}

main();
