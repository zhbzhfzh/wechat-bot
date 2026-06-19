// game.js — 微信 RPG 后端游戏逻辑
// 纯 Node.js，无浏览器依赖，用 JSON 文件替代 localStorage

const fs = require("fs");
const path = require("path");

const DATA_DIR = path.join(__dirname, "data", "rpg");

const HABITS = [
  { id: "water", name: "喝水 8 杯", difficulty: 1, icon: "💧", aliases: ["水", "喝水", "water"] },
  { id: "exercise", name: "运动 30 分钟", difficulty: 3, icon: "🏃", aliases: ["运动", "锻炼", "跑步", "健身", "sport"] },
  { id: "sleep", name: "23:00 前睡觉", difficulty: 2, icon: "😴", aliases: ["睡觉", "早睡", "sleep"] },
  { id: "read", name: "阅读 30 分钟", difficulty: 2, icon: "📖", aliases: ["读书", "看书", "阅读", "read"] },
  { id: "meditate", name: "冥想 10 分钟", difficulty: 1, icon: "🧘", aliases: ["冥想", "打坐", "meditate"] },
];

const BOSS_NAMES = ["懒惰魔王", "拖延巨龙", "废柴哥布林", "摆烂史莱姆", "摸鱼幽灵"];
const D_EXP = { 1: 50, 2: 100, 3: 200 };
const TITLES = ["新手勇者", "见习骑士", "精英战士", "皇家护卫", "传说英雄", "半神之体", "屠龙勇者", "至尊王者", "神话降临", "创世之神"];

const SHOP = [
  { id: "h1", type: "hat", name: "草帽", icon: "👒", price: 200 },
  { id: "h2", type: "hat", name: "魔法帽", icon: "🎩", price: 500 },
  { id: "h3", type: "hat", name: "皇冠", icon: "👑", price: 1200 },
  { id: "w1", type: "weapon", name: "木剑", icon: "🗡️", price: 300 },
  { id: "w2", type: "weapon", name: "火焰剑", icon: "⚔️", price: 800 },
  { id: "w3", type: "weapon", name: "圣剑", icon: "🔱", price: 2000 },
  { id: "p1", type: "pet", name: "小猫咪", icon: "🐱", price: 400 },
  { id: "p2", type: "pet", name: "小龙", icon: "🐉", price: 1000 },
  { id: "p3", type: "pet", name: "独角兽", icon: "🦄", price: 2500 },
];

const ACH = [
  { id: "s3", name: "持之以恒", desc: "连续 3 天", icon: "🔥", ck: g => g.streak >= 3 },
  { id: "s7", name: "习惯大师", desc: "连续 7 天", icon: "🌟", ck: g => g.streak >= 7 },
  { id: "t10", name: "初露锋芒", desc: "累计 10 次", icon: "⚔", ck: g => g.totalDone >= 10 },
  { id: "lv5", name: "超越自我", desc: "Lv.5", icon: "💪", ck: g => g.player.level >= 5 },
  { id: "b5", name: "猎魔专家", desc: "击败 5 Boss", icon: "👹", ck: g => g.bossesDefeated >= 5 },
  { id: "c1k", name: "小富即安", desc: "1000 金币", icon: "💰", ck: g => g.player.coins >= 1000 },
];

function defaultGame() {
  return {
    player: { name: "新手勇者", level: 1, exp: 0, coins: 0, hp: 100, maxHp: 100, equipped: { hat: null, weapon: null, pet: null } },
    habits: HABITS.map(h => ({ ...h, done: false })),
    streak: 0, bestStreak: 0, lastDate: "", lastCompletedDate: "",
    totalDone: 0, totalEarned: 0,
    boss: { name: "懒惰魔王", hp: 0, maxHp: 5, defeated: false, reward: 100 },
    bossIndex: 0, bossesDefeated: 0,
    achievements: [], inventory: [], history: {},
  };
}

function dt() { return new Date().toISOString().slice(0, 10); }

function loadGame(userId) {
  const file = path.join(DATA_DIR, `${userId}.json`);
  try {
    if (fs.existsSync(file)) {
      const g = JSON.parse(fs.readFileSync(file, "utf8"));
      g.bossesDefeated = g.bossesDefeated || 0;
      g.totalEarned = g.totalEarned || 0;
      g.history = g.history || {};
      return g;
    }
  } catch (e) { }
  return defaultGame();
}

function saveGame(userId, game) {
  const file = path.join(DATA_DIR, `${userId}.json`);
  fs.writeFileSync(file, JSON.stringify(game, null, 2), "utf8");
}

function spawnBoss(game) {
  game.bossIndex = (game.bossIndex + 1) % BOSS_NAMES.length;
  game.boss = { name: BOSS_NAMES[game.bossIndex], hp: 0, maxHp: 5, defeated: false, reward: 50 + Math.floor(Math.random() * 151) };
}

function checkDay(game) {
  const today = dt();
  if (game.lastDate && game.lastDate !== today) {
    const y = new Date(); y.setDate(y.getDate() - 1);
    if (game.lastDate !== y.toISOString().slice(0, 10)) game.streak = 0;
    game.habits.forEach(h => h.done = false);
    game.boss.hp = 0; game.boss.defeated = false;
    spawnBoss(game);
  }
  game.lastDate = today;
}

function recordHistory(game) {
  const d = dt();
  if (!game.history[d]) game.history[d] = {};
  game.habits.forEach(h => { game.history[d][h.id] = h.done; });
}

function matchHabit(cmd) {
  const lower = cmd.toLowerCase().trim();
  for (const h of HABITS) {
    const idx = HABITS.indexOf(h) + 1;
    if (cmd === String(idx)) return h;
    if (h.aliases.some(a => lower.includes(a))) return h;
    const full = `完成 ${h.name}`;
    if (cmd.includes(full)) return h;
  }
  return null;
}

function processCommand(cmd, userId) {
  const game = loadGame(userId);
  checkDay(game);
  const result = { replies: [], game };

  const h = matchHabit(cmd);
  if (h) {
    result.replies = doHabit(game, h, true);
  } else if (cmd === "打卡" || cmd === "全部完成" || cmd === "all") {
    let anyNew = false;
    game.habits.forEach(h => { if (!h.done) { doHabitSilent(game, h); anyNew = true; } });
    if (anyNew) {
      recordHistory(game);
      checkStreak(game);
      checkAchievements(game, result);
      result.replies.push("✅ 已批量完成所有未完成习惯！");
      result.replies.push(formatStatus(game));
    } else {
      result.replies.push("今天已经全部完成啦，真棒！🎉");
    }
  } else if (cmd === "状态" || cmd === "s" || cmd === "status") {
    result.replies.push(formatStatus(game));
  } else if (cmd === "任务" || cmd === "r") {
    result.replies.push(formatTasks(game));
  } else if (cmd === "boss" || cmd === "b") {
    result.replies.push(formatBoss(game));
  } else if (cmd === "商店" || cmd === "shop") {
    result.replies.push(formatShop(game));
  } else if (cmd === "成就" || cmd === "a") {
    result.replies.push(formatAchievements(game));
  } else if (cmd === "帮助" || cmd === "help") {
    result.replies.push(formatHelp());
  } else if (cmd === "重置" || cmd === "reset") {
    // 实际不在这里重置，需要确认。简单提示
    result.replies.push("⚠ 重置功能请通过网页版操作，或在公众号发送「确认重置」");
  } else if (cmd.startsWith("买 ") || cmd.startsWith("购买 ")) {
    const name = cmd.replace(/^(买|购买)\s+/, "").trim();
    result.replies.push(doBuy(game, name));
  } else if (cmd.startsWith("装备 ")) {
    const name = cmd.replace("装备 ", "").trim();
    result.replies.push(doEquip(game, name));
  } else {
    result.replies.push(`🤔 没听懂「${cmd}」……回复「帮助」看指令列表`);
  }

  saveGame(userId, game);
  return result;
}

function doHabit(game, h, done) {
  const replies = [];
  if (h.done) { replies.push(`${h.icon} ${h.name} 已完成过了~`); return replies; }
  h.done = true;
  const ef = D_EXP[h.difficulty];
  game.player.exp += ef;
  game.totalDone++;
  game.boss.hp = Math.min(game.boss.hp + 1, game.boss.maxHp);

  let r = `${h.icon} ✅ ${h.name} +${ef} EXP`;
  if (game.boss.hp >= game.boss.maxHp && !game.boss.defeated) {
    game.boss.defeated = true;
    game.player.coins += game.boss.reward;
    game.totalEarned += game.boss.reward;
    game.bossesDefeated++;
    r += `\n⚔ 击败 ${game.boss.name}！💰 +${game.boss.reward} G`;
  }
  replies.push(r);

  // 升级检查
  while (game.player.exp >= 100 * game.player.level) {
    game.player.exp -= 100 * game.player.level;
    game.player.level++;
    game.player.maxHp += 20;
    game.player.hp = game.player.maxHp;
    game.player.name = TITLES[Math.min(game.player.level - 1, TITLES.length - 1)];
    replies.push(`⬆ 升级！${game.player.name} Lv.${game.player.level}`);
  }

  recordHistory(game);
  checkStreak(game);
  checkAchievements(game, { replies });

  // 如果全完成，给个总结
  if (game.habits.every(h => h.done)) {
    replies.push("🎉 今日全部完成！你太强了！");
  }
  return replies;
}

function doHabitSilent(game, h) {
  if (h.done) return;
  h.done = true;
  game.player.exp += D_EXP[h.difficulty];
  game.totalDone++;
  game.boss.hp = Math.min(game.boss.hp + 1, game.boss.maxHp);
  if (game.boss.hp >= game.boss.maxHp && !game.boss.defeated) {
    game.boss.defeated = true;
    game.player.coins += game.boss.reward;
    game.totalEarned += game.boss.reward;
    game.bossesDefeated++;
  }
  while (game.player.exp >= 100 * game.player.level) {
    game.player.exp -= 100 * game.player.level;
    game.player.level++;
    game.player.maxHp += 20;
    game.player.hp = game.player.maxHp;
    game.player.name = TITLES[Math.min(game.player.level - 1, TITLES.length - 1)];
  }
}

function checkStreak(game) {
  if (game.habits.every(h => h.done)) {
    const y = new Date(); y.setDate(y.getDate() - 1);
    const ys = y.toISOString().slice(0, 10);
    const ts = dt();
    if (game.lastCompletedDate === ts) { } // already done today
    else if (game.lastCompletedDate === ys) { game.streak++; }
    else { game.streak = 1; }
    game.lastCompletedDate = ts;
    if (game.streak > game.bestStreak) game.bestStreak = game.streak;
  }
}

function checkAchievements(game, ctx) {
  const before = new Set(game.achievements);
  ACH.forEach(a => {
    if (!before.has(a.id) && a.ck(game)) {
      game.achievements.push(a.id);
      ctx.replies.push(`🏆 解锁成就：${a.icon} ${a.name} — ${a.desc}`);
    }
  });
}

function formatStatus(game) {
  const p = game.player;
  const done = game.habits.filter(h => h.done).length;
  const eq = p.equipped;
  const hat = SHOP.find(i => i.id === eq.hat);
  const wep = SHOP.find(i => i.id === eq.weapon);
  const pet = SHOP.find(i => i.id === eq.pet);
  return `${p.name} Lv.${p.level} · 🪙${p.coins}G · 🔥${game.streak}天
EXP: ${p.exp}/${100 * p.level} · HP: ${p.hp}/${p.maxHp}
✅ ${done}/5 · 🎩 ${hat ? hat.icon + hat.name : "无"} · ⚔ ${wep ? wep.icon + wep.name : "无"} · 🐾 ${pet ? pet.icon + pet.name : "无"}`;
}

function formatTasks(game) {
  let m = "📋 今日任务\n";
  game.habits.forEach((h, i) => {
    const s = h.done ? "✅" : "⬜";
    m += `\n${i + 1}.${s} ${h.icon} ${h.name} ${"★".repeat(h.difficulty)} +${D_EXP[h.difficulty]}`;
  });
  m += `\n\n回复数字打卡，如「1」`;
  return m;
}

function formatBoss(game) {
  const b = game.boss;
  if (b.defeated) return `💀 ${b.name} 已被击败！`;
  return `👹 ${b.name} · HP: ${b.hp}/${b.maxHp} · 💰${b.reward}G`;
}

function formatShop(game) {
  let m = "🏪 商店\n";
  SHOP.forEach(it => {
    const ow = game.inventory.includes(it.id);
    const eq = (it.type === "hat" ? game.player.equipped.hat === it.id :
      it.type === "weapon" ? game.player.equipped.weapon === it.id :
        game.player.equipped.pet === it.id);
    m += `\n${it.icon} ${it.name} · ${it.price}G ${ow ? (eq ? "⚡已装备" : "✔已拥有") : ""}`;
  });
  m += `\n\n余额: ${game.player.coins}G · 回复「买 物品名」`;
  return m;
}

function doBuy(game, name) {
  const it = SHOP.find(i => i.name.includes(name));
  if (!it) return `🤔 商店没有「${name}」`;
  if (game.inventory.includes(it.id)) return `${it.icon} ${it.name} 已拥有`;
  if (game.player.coins < it.price) return `💰 金币不足！需要 ${it.price}G`;
  game.player.coins -= it.price;
  game.inventory.push(it.id);
  game.player.equipped[it.type] = it.id;
  return `✅ 购买 ${it.icon} ${it.name} 并已装备！`;
}

function doEquip(game, name) {
  const it = SHOP.find(i => i.name.includes(name));
  if (!it) return `🤔 找不到「${name}」`;
  if (!game.inventory.includes(it.id)) return `❌ 还未拥有 ${it.name}`;
  game.player.equipped[it.type] = it.id;
  return `⚡ 已装备 ${it.icon} ${it.name}`;
}

function formatAchievements(game) {
  let m = "🏆 成就\n";
  ACH.forEach(a => {
    const done = game.achievements.includes(a.id);
    m += `\n${done ? "✅" : "⬜"} ${a.icon} ${a.name} — ${a.desc}`;
  });
  return m;
}

function formatHelp() {
  return `📖 指令
• 数字 1-5 — 打卡习惯
• 打卡 — 一键全完成
• 状态 / 任务 / boss / 商店
• 买 物品名 — 购买
• 装备 物品名 — 穿装备
• 成就 / 帮助 / 重置`;
}

module.exports = { processCommand, loadGame, saveGame, checkDay, spawnBoss, defaultGame };
