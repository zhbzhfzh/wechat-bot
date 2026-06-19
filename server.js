// server.js — 统一微信机器人 (RPG + 灵魂树洞)
const express = require("express");
const crypto = require("crypto");
const { parseStringPromise, Builder } = require("xml2js");
const { processCommand } = require("./rpg");
const { generateReply, welcomeMessage, loadMemory, saveMemory } = require("./soul");
const fs = require("fs");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3002;
const TOKEN = process.env.WX_TOKEN || "unibot2024";
const DATA_DIR = path.join(__dirname, "data");

// ============ 用户状态管理 ============
function getUserState(userId) {
  const file = path.join(DATA_DIR, `${userId}.json`);
  try {
    if (fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (e) { }
  return { mode: null, firstTime: true };
}

function saveUserState(userId, state) {
  const file = path.join(DATA_DIR, `${userId}.json`);
  fs.writeFileSync(file, JSON.stringify(state, null, 2), "utf8");
}

// ============ 微信验证 ============
app.get("/wx", (req, res) => {
  const { signature, timestamp, nonce, echostr } = req.query;
  const arr = [TOKEN, timestamp, nonce].sort();
  const hash = crypto.createHash("sha1").update(arr.join("")).digest("hex");
  if (hash === signature) { console.log("✅ 验签成功"); res.send(echostr); }
  else { console.log("❌ 验签失败"); res.status(403).send("fail"); }
});

// ============ 接收消息 ============
app.post("/wx", express.text({ type: "text/xml" }), async (req, res) => {
  try {
    const parsed = await parseStringPromise(req.body, { explicitArray: false });
    const xml = parsed.xml;
    const msgType = xml.MsgType;
    const fromUser = xml.FromUserName;
    const toUser = xml.ToUserName;

    let replyContent = "";
    const state = getUserState(fromUser);

    if (msgType === "event" && xml.Event === "subscribe") {
      state.firstTime = true;
      state.mode = null;
      saveUserState(fromUser, state);
      replyContent = `⚔🌳 欢迎！我是多功能助手，有两种模式：\n\n🎮 习惯 RPG — 打卡养成，升级打怪\n💬 灵魂树洞 — 人格聊天，倾听陪伴\n\n回复数字选择：\n「1」习惯 RPG\n「2」灵魂树洞`;
    } else if (msgType === "text") {
      const cmd = xml.Content.trim();
      console.log(`📩 [${state.mode||"新"}] ${cmd.substring(0, 30)}`);

      // 全局切换命令
      if (cmd === "1" && state.mode === null) {
        state.mode = "rpg";
        saveUserState(fromUser, state);
        replyContent = "🎮 进入习惯 RPG 模式！\n\n回复「任务」查看今日清单，回复「帮助」看指令。";
      } else if (cmd === "2" && state.mode === null) {
        state.mode = "soul";
        saveUserState(fromUser, state);
        const mem = loadMemory(fromUser);
        replyContent = "💬 进入灵魂树洞模式！\n\n" + welcomeMessage(mem);
        saveMemory(fromUser, mem);
      } else if (cmd === "切换 RPG" || cmd === "切换 习惯") {
        state.mode = "rpg";
        saveUserState(fromUser, state);
        replyContent = "🎮 已切换到习惯 RPG！回复「任务」开始。";
      } else if (cmd === "切换 树洞" || cmd === "切换 聊天") {
        state.mode = "soul";
        saveUserState(fromUser, state);
        const mem = loadMemory(fromUser);
        replyContent = "💬 已切换到灵魂树洞！\n\n" + welcomeMessage(mem);
        saveMemory(fromUser, mem);
      } else if (cmd === "模式") {
        replyContent = state.mode === "rpg"
          ? "🎮 当前：习惯 RPG\n回复「切换 树洞」进入聊天模式"
          : state.mode === "soul"
            ? "💬 当前：灵魂树洞\n回复「切换 RPG」进入游戏模式"
            : "🤔 还没选模式！回复「1」习惯RPG 或「2」灵魂树洞";
      } else if (cmd === "帮助") {
        if (state.mode === "rpg") {
          replyContent = `🎮 习惯 RPG 指令\n• 数字 1-5 — 打卡\n• 状态 / 任务 / boss / 商店\n• 买 物品名 / 装备 物品名\n• 成就 / 打卡\n\n💡 回复「切换 树洞」进入聊天模式`;
        } else if (state.mode === "soul") {
          replyContent = `💬 灵魂树洞指令\n• 随便聊天，我会记住你的话\n• 切换人格 老树/阿星/小暖\n• 今天的我 / 你记得什么\n\n💡 回复「切换 RPG」进入游戏模式`;
        } else {
          replyContent = "请先选择模式：回复「1」习惯RPG 或「2」灵魂树洞";
        }
      } else if (state.mode === "rpg") {
        // RPG 模式
        const result = processCommand(cmd, fromUser);
        replyContent = result.replies.join("\n\n").substring(0, 2000);
        // 保存 RPG 状态到 user state
        state.rpgState = result.game;
        saveUserState(fromUser, state);
      } else if (state.mode === "soul") {
        // 树洞模式
        const mem = loadMemory(fromUser);
        replyContent = generateReply(cmd, mem, fromUser);
        saveMemory(fromUser, mem);
      } else {
        replyContent = "👋 请先选择模式：\n「1」🎮 习惯 RPG\n「2」💬 灵魂树洞";
      }
    }

    if (replyContent) {
      const builder = new Builder({ headless: true, rootName: "xml" });
      const obj = {
        ToUserName: fromUser,
        FromUserName: toUser,
        CreateTime: Math.floor(Date.now() / 1000),
        MsgType: "text",
        Content: replyContent,
      };
      res.type("text/xml").send(builder.buildObject(obj));
    } else {
      res.send("success");
    }
  } catch (e) {
    console.error("错误:", e.message);
    res.send("success");
  }
});

// ============ 修复 RPG 引擎的存储路径 ============
// rpg.js 使用相对路径 ./data/，我们统一用同一个 data 目录，没问题

app.get("/health", (_, r) => r.json({ name: "unified-bot", modes: ["rpg","soul"], status: "ok" }));

app.listen(PORT, () => {
  console.log(`⚔🌳 统一机器人启动 :${PORT}`);
  console.log(`📡 Webhook: http://localhost:${PORT}/wx`);
  console.log(`💡 测试号 Token: ${TOKEN}`);
});
