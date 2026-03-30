import express from "express";
import axios from "axios";

const app = express();
app.use(express.json());

// 🔑 環境変数（後で設定）
const LINE_TOKEN = process.env.LINE_CHANNEL_ACCESS_TOKEN;
const DIFY_API_KEY = process.env.DIFY_API_KEY;

// Webhook
app.post("/webhook", async (req, res) => {
  // LINEは短時間で200応答が必要。先にACKして裏で処理する。
  res.sendStatus(200);

  const events = req.body?.events ?? [];
  await Promise.allSettled(
    events.map(async (event) => {
      try {
        if (event?.type !== "message" || event?.message?.type !== "text") return;

        const userMessage = event.message.text;
        const replyToken = event.replyToken;

        // 🔥 Difyに送信
        const difyResponse = await axios.post(
          "https://api.dify.ai/v1/chat-messages",
          {
            inputs: {},
            query: userMessage,
            response_mode: "blocking",
            user: "line-user",
          },
          {
            headers: {
              Authorization: `Bearer ${DIFY_API_KEY}`,
              "Content-Type": "application/json",
            },
            timeout: 15000,
          }
        );

        const aiMessage = difyResponse?.data?.answer ?? "すみません、うまく回答できませんでした。";

        // 🔥 LINEに返信
        await axios.post(
          "https://api.line.me/v2/bot/message/reply",
          {
            replyToken,
            messages: [
              {
                type: "text",
                text: aiMessage,
              },
            ],
          },
          {
            headers: {
              Authorization: `Bearer ${LINE_TOKEN}`,
              "Content-Type": "application/json",
            },
            timeout: 15000,
          }
        );
      } catch (error) {
        console.error(error.response?.data || error.message);
      }
    })
  );
});

// サーバー起動
const port = Number(process.env.PORT) || 3000;
app.listen(port, () => {
  console.log(`Server running on port ${port}`);
});