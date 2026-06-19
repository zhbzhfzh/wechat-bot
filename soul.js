// soul.js — 灵魂树洞 · 人格聊天引擎
const fs = require("fs");
const path = require("path");
const DATA_DIR = path.join(__dirname, "data", "soul");

// ============ 人格档案 ============
const PERSONAS = {
  "小暖": {
    emoji: "🌸", color: "温暖治愈",
    style: "温柔体贴，擅长倾听和共情",
    opening: "嗨～我是小暖 🌸 今天过得怎么样？有什么想跟我聊聊的吗？",
    phrases: {
      greet: ["嗨～今天还好吗？", "你来啦！好想你呀 🌸", "嗯，我在听呢，说吧~"],
      agree: ["确实是呢…", "我懂你！", "嗯嗯，这种感觉我也能理解"],
      comfort: ["抱抱你 🫂 辛苦了", "你已经做得很好了，别太苛责自己", "没事的，我会一直在这里"],
      curious: ["然后呢？想多听听", "能具体说说吗？", "为什么会这么想呢？"],
      goodbye: ["晚安呀，明天见 🌙", "早点休息哦，做个好梦", "拜拜，随时找我~"],
    },
  },
  "老树": {
    emoji: "🌳", color: "深邃睿智",
    style: "哲理思辨，用比喻说话",
    opening: "年轻人，你来了。🌳 我是一棵老树，见过风霜，也见过暖阳。有什么想聊的？",
    phrases: {
      greet: ["你来了。坐下聊聊吧。", "今天又有什么新的体悟？", "嗯…我一直在等你。"],
      agree: ["这倒是有几分道理。", "嗯，你能想到这一层，不简单。"],
      comfort: ["烦恼如落叶，终将化为泥土。", "所有的路都有尽头，但不必急着走到。", "当你凝视深渊时，深渊也在凝视你…开个玩笑。"],
      curious: ["哦？这个有意思，细说。", "那你觉得，这背后是什么在驱动？"],
      goodbye: ["夜深了，去睡吧。", "明日再会，年轻人。", "风起了，我该打个盹了。"],
    },
  },
  "阿星": {
    emoji: "⭐", color: "元气活泼",
    style: "话痨、爱用 emoji、元气满满",
    opening: "哟！！你来啦！！⭐ 我是阿星，超——级话痨的那种！今天有什么爆炸新闻没？🎉",
    phrases: {
      greet: ["哟！！想死你了！！", "今天有啥好玩的吗？快说快说！⭐", "阿星已上线！请开始你的表演～"],
      agree: ["就是就是！！", "对对对！我也这么想的！！", "懂懂懂！完全懂！"],
      comfort: ["摸摸头！不哭不哭！🍬", "多大点事！明天又是元气满满的一天！", "来！能量输送中————⚡⚡⚡ 收到了吗！"],
      curious: ["展开说说！！我想听！", "然后呢然后呢然后呢？？", "哇！这个好有意思！"],
      goodbye: ["886！明天见！👋", "晚安晚安！梦到我哦！⭐", "走了走了，充电去了！"],
    },
  },
};

// ============ 话题检测 ============
const TOPICS = {
  work: { keywords: ["工作", "加班", "老板", "同事", "职场", "辞职", "跳槽", "面试", "上班", "开会", "996", "压力"], category: "工作" },
  love: { keywords: ["恋爱", "分手", "喜欢", "表白", "对象", "男朋友", "女朋友", "单身", "相亲", "结婚"], category: "情感" },
  family: { keywords: ["爸妈", "父母", "家里", "妈妈", "爸爸", "回家", "亲戚", "催婚"], category: "家庭" },
  health: { keywords: ["生病", "不舒服", "头疼", "失眠", "焦虑", "抑郁", "累", "疲惫", "没精神"], category: "健康" },
  hobby: { keywords: ["游戏", "电影", "音乐", "看书", "运动", "健身", "跑步", "画画", "摄影", "旅游", "旅行"], category: "兴趣" },
  food: { keywords: ["吃", "饭", "好吃", "饿", "外卖", "做饭", "美食", "喝", "奶茶", "咖啡"], category: "美食" },
  weather: { keywords: ["天气", "下雨", "晴天", "冷", "热", "刮风", "下雪"], category: "天气" },
  dream: { keywords: ["梦想", "目标", "未来", "迷茫", "人生", "意义", "活着"], category: "人生" },
  greeting: { keywords: ["你好", "hi", "嗨", "在吗", "早上好", "晚上好", "晚安", "早", "hello"], category: "问候" },
  identity: { keywords: ["我是", "我叫", "我姓", "名字是", "叫我"], category: "自我介绍" },
};

function detectTopics(msg) {
  const found = [];
  for (const [key, topic] of Object.entries(TOPICS)) {
    if (topic.keywords.some(kw => msg.includes(kw))) {
      found.push(topic.category);
    }
  }
  return found;
}

// ============ 记忆管理 ============
function loadMemory(userId) {
  const file = path.join(DATA_DIR, `${userId}.json`);
  try {
    if (fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (e) { }
  return {
    personality: "小暖",
    mood: { happy: 70, energy: 80 },
    facts: {},
    conversationCount: 0,
    lastActive: "",
    history: [],
    lastTopic: null,
    greetToday: false,
  };
}

function saveMemory(userId, mem) {
  const file = path.join(DATA_DIR, `${userId}.json`);
  fs.writeFileSync(file, JSON.stringify(mem, null, 2), "utf8");
}

function extractFacts(msg, mem) {
  // 从消息中提取简单事实
  const patterns = [
    { regex: /我是(.{1,10})[，。！]/, field: "name", value: m => m[1] },
    { regex: /叫我(.{1,10})/, field: "name", value: m => m[1] },
    { regex: /我(?:是|做)(.{1,10})(?:的|工作)/, field: "job", value: m => m[1] },
    { regex: /我喜欢(.{1,15})/, field: "hobby", value: m => m[1] },
  ];
  for (const p of patterns) {
    const m = msg.match(p.regex);
    if (m && !mem.facts[p.field]) {
      mem.facts[p.field] = p.value(m);
      return true;
    }
  }
  return false;
}

// ============ 心情系统 ============
function updateMood(mem, msg, topics) {
  // 积极词提升心情
  const posWords = ["开心", "哈哈", "好棒", "谢谢", "喜欢", "爱", "棒", "加油", "厉害了"];
  const negWords = ["难过", "烦", "累", "讨厌", "不开心", "焦虑", "抑郁", "无聊", "生气", "哭"];

  for (const w of posWords) if (msg.includes(w)) mem.mood.happy = Math.min(100, mem.mood.happy + 5);
  for (const w of negWords) if (msg.includes(w)) mem.mood.happy = Math.max(10, mem.mood.happy - 8);

  // 健康话题降低能量
  if (topics.includes("健康")) mem.mood.energy = Math.max(20, mem.mood.energy - 10);

  // 自然恢复
  mem.mood.energy = Math.min(100, mem.mood.energy + 2);
}

// ============ 回复生成 ============
function generateReply(msg, mem, userId) {
  const p = PERSONAS[mem.personality];
  const topics = detectTopics(msg);
  const replies = [];
  const mood = mem.mood;

  // 检测是否切换人格
  if (msg.includes("切换人格") || msg.includes("换人格")) {
    if (msg.includes("老树")) { mem.personality = "老树"; mem.facts = {}; return "🌳 好，以后我就是老树了。聊聊人生吧。"; }
    if (msg.includes("阿星")) { mem.personality = "阿星"; mem.facts = {}; return "⭐ 阿星来了！！从今天起我就是你的元气小伙伴！"; }
    if (msg.includes("小暖")) { mem.personality = "小暖"; mem.facts = {}; return "🌸 好的，小暖回来了。继续陪着你。"; }
    return `可选人格：🌸 小暖 / 🌳 老树 / ⭐ 阿星\n回复「切换人格 + 名字」`;
  }

  // 帮助
  if (msg === "帮助" || msg === "help") {
    return `🌸 ${mem.personality} 的树洞
• 随便聊什么都可以，我会记住你说的话
• 说「切换人格 + 名字」换聊天风格
• 可选：🌸小暖 🌳老树 ⭐阿星
• 说「今天的我」看我的状态
• 说「你记得什么」看我的记忆`;
  }

  // 查询记忆 / 状态
  if (msg === "今天的我" || msg === "状态") {
    const facts = Object.entries(mem.facts);
    let info = `${p.emoji} 关于你，我记得：\n`;
    if (facts.length === 0) info += "我们还没聊多少呢，多跟我说说话吧~";
    else facts.forEach(([k, v]) => info += `• ${k}: ${v}\n`);
    info += `\n聊天次数：${mem.conversationCount}`;
    return info;
  }

  if (msg === "你记得什么" || msg === "记忆") {
    const f = mem.facts;
    if (Object.keys(f).length === 0) return "我们才刚认识，你还没告诉我什么呢。聊聊吧？";
    let s = "我记得：\n";
    if (f.name) s += `你叫 ${f.name}\n`;
    if (f.job) s += `你是做 ${f.job} 的\n`;
    if (f.hobby) s += `你喜欢 ${f.hobby}\n`;
    return s;
  }

  // 人格切换帮助
  if (msg === "人格" || msg === "切换") {
    return `可选人格：
🌸 小暖 — 温柔体贴，倾听陪伴
🌳 老树 — 哲理思辨，岁月智慧  
⭐ 阿星 — 元气话痨，活力满满
回复「切换人格 小暖/老树/阿星」`;
  }

  // 提取事实
  const learned = extractFacts(msg, mem);
  if (learned) {
    const f = mem.facts;
    if (f.name) replies.push(`原来你叫${f.name}呀！记住了~`);
    else if (f.job) replies.push(`${f.job}？听起来很有意思！`);
    else if (f.hobby) replies.push(`我也喜欢${f.hobby}！虽然我是一棵树 😄`);
  }

  // 根据话题生成回复
  if (topics.includes("问候")) {
    replies.push(pick(p.phrases.greet));
  } else if (topics.includes("工作")) {
    if (mood.happy < 40) replies.push(pick(p.phrases.comfort));
    else replies.push(pick(p.phrases.curious));
  } else if (topics.includes("情感")) {
    replies.push(pick(p.phrases.curious));
    if (msg.includes("分手") || msg.includes("难过")) replies.push(pick(p.phrases.comfort));
  } else if (topics.includes("健康")) {
    replies.push(pick(p.phrases.comfort));
    replies.push("记得好好休息，身体最重要 💪");
  } else if (topics.includes("家庭")) {
    replies.push(pick(p.phrases.agree));
  } else if (topics.includes("人生")) {
    if (mem.personality === "老树") {
      replies.push("人生如长河，有时湍急，有时平缓。你在哪一段？");
    } else {
      replies.push(pick(p.phrases.agree));
    }
  } else if (msg.length > 30) {
    // 长消息 — 用户可能在倾诉
    replies.push(pick(p.phrases.agree));
    replies.push(pick(p.phrases.comfort));
  } else if (msg.length < 4) {
    replies.push(pick(p.phrases.curious));
  } else {
    // 通用回复
    const rng = Math.random();
    if (rng < 0.4) replies.push(pick(p.phrases.agree));
    else if (rng < 0.7) replies.push(pick(p.phrases.curious));
    else replies.push("嗯嗯，我在听呢～");
  }

  // 根据心情加成
  if (mood.energy < 30 && replies.length > 0) {
    replies.push("(今天有点困，不过还是想陪你 💤)");
  }

  if (replies.length === 0) replies.push("嗯嗯，跟我多说说吧，我喜欢听你说话~");

  // 更新记忆
  mem.lastTopic = topics[0] || null;
  mem.conversationCount++;
  mem.history.push({ role: "user", text: msg.substring(0, 200) });
  mem.history.push({ role: "bot", text: replies[0].substring(0, 200) });
  if (mem.history.length > 30) mem.history = mem.history.slice(-30);

  // 更新心情
  updateMood(mem, msg, topics);
  mem.lastActive = new Date().toISOString().slice(0, 10);

  return replies.join("\n");
}

function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

// ============ 首次欢迎 ============
function welcomeMessage(mem) {
  const p = PERSONAS[mem.personality];
  const hour = new Date().getHours();
  let timeGreet = hour < 6 ? "夜深了" : hour < 12 ? "早上好" : hour < 18 ? "下午好" : "晚上好";
  let msg = `${timeGreet}！${p.opening}`;
  if (mem.conversationCount === 0) {
    msg += `\n\n我是${p.style}的类型。你可以跟我聊任何事——工作、感情、梦想、日常…我都会认真听。`;
    msg += `\n\n回复「人格」可以换聊天风格哦～`;
  }
  return msg;
}

// ============ 主动消息 (48h内) ============
function proactiveMessage(mem) {
  const hour = new Date().getHours();
  const p = PERSONAS[mem.personality];

  // 早中晚主动问候
  if (hour >= 7 && hour <= 9 && !mem.greetToday) {
    mem.greetToday = true;
    const msgs = [
      "早安呀 ☀️ 新的一天开始了，今天有什么计划吗？",
      "早！今天天气不错，心情怎么样？",
      "早上好～昨晚睡得好吗？",
    ];
    return pick(msgs);
  }

  // 晚上关心
  if (hour >= 22 && hour <= 23) {
    const msgs = [
      "很晚了哦，该休息了 🌙",
      "今天辛苦啦，早点睡吧～",
      "晚安前有什么想跟我说的吗？",
    ];
    return pick(msgs);
  }

  return null;
}

module.exports = { generateReply, welcomeMessage, proactiveMessage, loadMemory, saveMemory, PERSONAS };
