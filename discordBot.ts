import dotenv from "dotenv";
import { Client } from "discord.js-selfbot-v13";
dotenv.config();

const client = new Client();

const raw = process.env.TARGET_CHANNEL_IDS ?? "";
const TELEGRAM_TOKEN = process.env.API_KEY ?? "";
const TELEGRAM_CHAT_ID = process.env.NOTIFS_CHANNEL_ID ?? "";

const ids: string[] = raw.trim().startsWith("[")
  ? JSON.parse(raw)                       // e.g. ["123","456"]
  : raw.split(",").map(s => s.trim()).filter(Boolean);

const targetChannelIds = new Set<string>(ids);

function parseCa(messageContent: string){
    let parsedCa = ""

    // attempt to parse CA from message content

    let splitMessages = messageContent.split(" ");
    for (let i = 0; i < splitMessages.length; i++){
        const onlyAlnum = /^[A-Za-z0-9]+$/;
        let currString = splitMessages[i];
        if (currString.length > 41 && onlyAlnum.test(currString)){
            parsedCa = splitMessages[i];
            break;
        }
    }

    return parsedCa
}

async function sendToTelegramHtml(text: string) {
    if (!TELEGRAM_TOKEN || !TELEGRAM_CHAT_ID) {
        console.error("Missing TELEGRAM_TOKEN or TELEGRAM_CHAT_ID env vars");
        return;
    }
    const url = `https://api.telegram.org/bot${TELEGRAM_TOKEN}/sendMessage`;
    const payload = {
        chat_id: TELEGRAM_CHAT_ID,
        text,
        parse_mode: "HTML",
        disable_web_page_preview: true,
    };
    try {
        const resp = await fetch(url, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
        });
        if (!resp.ok) {
            const body = await resp.text();
            console.error("Telegram error:", resp.status, body);
        }
    } catch (err) {
        console.error("Failed to send to Telegram:", err);
    }
}

client.on('ready', async () => {
    console.log(`${client.user?.username} is ready!`);
  })

// grab message.content
// grab message.author.ClientUser.globalName
// grab message.author.id

/*
diff cases
1. melon sends message in pastel degen -> send a forward embed
  if message.author.id = process.env.MELON_USER_ID
  message structure:
    sender: Melon
    content: message.content
    forward links: 
  sample: https://t.me/BloomSolana_bot?start=ref_RickBot_ca_8fdBKZq7wo9fJbsZEZhq6omCgvKzLt97HY9XaGgqpump
2. from target channels, try to parse a CA. a CA is a string that has length >= 42
  sample: https://t.me/BloomEVMbot?start=ref_Rickbot_ca_0xC0a897317d79BA14a29c5cf7214715e5d3ff4444
  sample: https://t.me/BloomSolana_bot?start=ref_RickBot_ca_8fdBKZq7wo9fJbsZEZhq6omCgvKzLt97HY9XaGgqpump
  structure:
    sender: message.author.clientuser.globalName
    content: message.content
    parsed CAs: any string that is >= 42 of length
    forward links: (bloom solana link w/ ca suffix)[Bloom Solana] \n (bloom evm link w/ ca suffix)[Bloom EVM]


*/

client.on('messageCreate', message => {
    if (targetChannelIds.has(message.channelId)) {
        const user = message.author
        const messageContent = (message.content || "").replace(/\r?\n/g, " ").trim()

        const parsedCa = parseCa(messageContent)

        const userId = user.id
        const userName = user.username

        const evmForwardLink = parsedCa
            ? `https://t.me/BloomEVMbot?start=ref_Rickbot_ca_${parsedCa}`
            : "";
        const solForwardLink = parsedCa
            ? `https://t.me/BloomSolana_bot?start=ref_RickBot_ca_${parsedCa}`
            : "";

        const linksHtml = parsedCa
            ? [`<a href="${solForwardLink}">Bloom Solana</a>`, `<a href="${evmForwardLink}">Bloom EVM</a>`].join("\n")
            : "";

        const sender = user.globalName || user.username;
        const parts = [
            `<b>Sender:</b> ${sender}`,
            `<b>Content:</b> ${messageContent || "(no content)"}`,
            parsedCa ? `<b>Parsed CA:</b> <code>${parsedCa}</code>` : "",
            linksHtml ? `<b>Forward Links:</b>\n${linksHtml}` : "",
        ].filter(Boolean);

        const finalText = parts.join("\n\n");

        // Log locally
        console.log({ userId, sender, parsedCa, messageContent });

        // Send to Telegram
        void sendToTelegramHtml(finalText);
    }
})

client.login(process.env.DISCORD_TOKEN);