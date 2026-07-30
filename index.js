require("dotenv").config();

const { Client } = require("discord.js-selfbot-v13");
const { keepAlive } = require("./keep_alive");
keepAlive();

const TOKEN = process.env.TOKEN;
const TARGET_CHANNEL = "1336318353878286336";
const TARGET_BOT_ID = "574652751745777665";
const BUFFER_MS = 5000;

const client = new Client({ checkUpdate: false });

let pendingTimeout = null;

function findFishButton(components) {
  for (const comp of components) {
    if ((comp.type === "BUTTON" || comp.type === 2) && (comp.label || "").includes("Fish Again")) {
      return comp;
    }
    if (comp.components?.length) {
      const found = findFishButton(comp.components);
      if (found) return found;
    }
  }
  return null;
}

async function clickButtonRaw(message, button) {
  const body = {
    type: 3,
    nonce: String(Date.now()),
    guild_id: message.guildId,
    channel_id: message.channelId,
    message_id: message.id,
    application_id: TARGET_BOT_ID,
    session_id: client.ws.shards.first()?.sessionId || "0",
    data: {
      component_type: 2,
      custom_id: button.customId,
    },
    message_flags: message.flags?.bitfield ?? 0,
  };

  const res = await fetch("https://discord.com/api/v9/interactions", {
    method: "POST",
    headers: {
      "Authorization": TOKEN,
      "Content-Type": "application/json",
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
    },
    body: JSON.stringify(body),
  });

  if (res.status === 204 || res.status === 200) {
    console.log(`[Axiom] ✅ Bấm "Fish Again" lúc ${new Date().toLocaleTimeString()}`);
  } else {
    const text = await res.text();
    console.error(`[Axiom] ❌ HTTP ${res.status}:`, text);
  }
}

function parseCooldown(content) {
  const match = content.match(/cooldown[:\s*]+\*{0,2}([\d.]+)\*{0,2}s/i)
               || content.match(/wait\s+\*{0,2}([\d.]+)\*{0,2}s/i);
  if (match) return parseFloat(match[1]);
  return null;
}

function scheduleClick(message, button, delayMs) {
  if (pendingTimeout) clearTimeout(pendingTimeout);
  console.log(`[Axiom] ⏳ Chờ ${(delayMs / 1000).toFixed(1)}s rồi bấm...`);
  pendingTimeout = setTimeout(async () => {
    await clickButtonRaw(message, button);
    pendingTimeout = null;
  }, delayMs);
}

client.on("ready", () => {
  console.log(`[Axiom] Logged in as ${client.user.tag}`);
});

client.on("messageCreate", async (message) => {
  if (message.channelId !== TARGET_CHANNEL) return;
  if (message.author.id !== TARGET_BOT_ID) return;

  const content = message.content || "";
  if (content.toLowerCase().includes("cooldown")) {
    const secs = parseCooldown(content);
    if (secs) {
      console.log(`[Axiom] 🕐 Bot báo cooldown ${secs}s`);
      const msgs = await message.channel.messages.fetch({ limit: 10 });
      const fishMsg = msgs.find(m =>
        m.author.id === TARGET_BOT_ID && findFishButton(m.components)
      );
      if (fishMsg) {
        const btn = findFishButton(fishMsg.components);
        scheduleClick(fishMsg, btn, secs * 1000 + BUFFER_MS);
      }
    }
    return;
  }

  if (!message.components?.length) return;

  const targetButton = findFishButton(message.components);
  if (!targetButton) return;

  scheduleClick(message, targetButton, BUFFER_MS);
});

client.login(TOKEN);
