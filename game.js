"use strict";

const GAME = {
  maxHp: 100,
  startingPower: 24,
  coinsPerCorrect: 12,
  reviveHp: 45,
  questionsPerStage: 5
};

const STAGES = [
  { name: "小隕石", place: "赤砂撞擊坑", asset: "meteor", hp: 70, damage: 12 },
  { name: "外星史萊姆", place: "螢光沼澤", asset: "slime", hp: 72, damage: 14 },
  { name: "壞機器人", place: "齒輪工坊", asset: "robot", hp: 80, damage: 17 },
  { name: "飛碟", place: "月光停機坪", asset: "ufo", hp: 90, damage: 20 },
  { name: "黑洞大王", place: "黑洞王座", asset: "king", hp: 96, damage: 23 }
];

const ITEMS = {
  potion: { name: "回血藥水", price: 24, amount: 35 },
  crystal: { name: "攻擊水晶", price: 36, amount: 8 },
  charm: { name: "復活符", price: 30 }
};

const byId = (id) => document.getElementById(id);
const panel = byId("panel");
const route = byId("route");
let state;

function character(asset) {
  return "assets/characters/" + asset + ".png";
}

function shuffleOptions(question) {
  const order = question.options.map((_, index) => index);
  for (let index = order.length - 1; index > 0; index--) {
    const other = Math.floor(Math.random() * (index + 1));
    [order[index], order[other]] = [order[other], order[index]];
  }
  if (order.every((value, index) => value === index)) {
    order.push(order.shift());
  }
  return order;
}

function startGame(mode) {
  state = {
    mode, stage: 0, index: 0, cleared: 0, hp: GAME.maxHp,
    enemyHp: STAGES[0].hp, power: GAME.startingPower, coins: 0, charms: 0,
    correct: 0, answered: 0, defeatedBy: "",
    questions: QUESTION_BANK.map(question => ({ ...question, order: shuffleOptions(question) }))
  };
  if (mode === "intro") renderIntro();
  else renderQuestion();
}

function renderArena() {
  const stage = STAGES[state.stage];
  const shopping = state.mode === "shop";
  const arena = byId("arena");
  arena.style.backgroundImage = 'url("assets/backgrounds/' + (shopping ? "shop" : stage.asset) + '.png")';
  byId("sector").textContent = shopping ? "補給時間" : "星際試煉";
  byId("place").textContent = shopping ? "星際補給站" : stage.place;
  byId("round").textContent = "第 " + (state.stage + 1) + "／" + STAGES.length + " 關";
  byId("fighters").style.visibility = shopping ? "hidden" : "visible";
  byId("enemy").src = character(stage.asset);
  byId("enemyGauge").hidden = shopping;
  byId("heroHp").textContent = state.hp + "／" + GAME.maxHp + " HP";
  byId("enemyName").textContent = stage.name;
  byId("enemyHp").textContent = state.enemyHp + "／" + stage.hp + " HP";
  byId("heroMeter").max = GAME.maxHp;
  byId("heroMeter").value = state.hp;
  byId("enemyMeter").max = stage.hp;
  byId("enemyMeter").value = state.enemyHp;
  byId("coins").textContent = state.coins;
  byId("power").textContent = state.power;
  byId("charms").textContent = state.charms;

  route.replaceChildren(...STAGES.map((entry, index) => {
    const stop = document.createElement("div");
    stop.className = index < state.cleared ? "stop done" : "stop";
    if (index === state.stage) stop.setAttribute("aria-current", "step");
    const icon = document.createElement("img");
    icon.src = character(entry.asset);
    icon.alt = "";
    stop.append(icon, (index < state.cleared ? "✓ " : "") + entry.name);
    return stop;
  }));
}

function action(label, callback) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "primary";
  button.textContent = label;
  button.addEventListener("click", callback);
  panel.append(button);
  return button;
}

function focusHeading() {
  panel.querySelector("[tabindex='-1']")?.focus({ preventScroll: true });
  if (panel.getBoundingClientRect().top < 0) panel.scrollIntoView({ block: "start" });
}

function renderIntro() {
  renderArena();
  panel.innerHTML = `
    <div class="intro">
      <h1 class="title">勇者試煉</h1>
      <p class="intro-copy">戴上潛水頭盔，出發挑戰五關。用華語閱讀力打倒怪物，完成 ${QUESTION_BANK.length} 題 B1 試煉。</p>
      <ul class="rules">
        <li><strong>答對</strong>　攻擊怪物並賺取金幣。</li>
        <li><strong>答錯</strong>　失去生命值，立即查看正解與解析。</li>
        <li><strong>每關結束</strong>　擊敗怪物即可到商店補給。</li>
      </ul>
    </div>`;
  action("開始試煉", () => startGame("battle"));
}

function renderPassage(question) {
  const passage = byId("passage");
  const blank = "＿＿" + question.id + "＿＿";
  const parts = question.passage.split(blank);
  parts.forEach((part, index) => {
    if (index > 0) {
      const mark = document.createElement("mark");
      mark.textContent = blank;
      passage.append(mark);
    }
    passage.append(part);
  });
}

function renderQuestion() {
  renderArena();
  const question = state.questions[state.index];
  const number = state.index % GAME.questionsPerStage + 1;
  panel.innerHTML = `
    <p class="eyebrow" id="questionMeta"></p>
    <div id="passage" class="passage" aria-label="閱讀材料"></div>
    <h2 id="prompt" class="prompt" tabindex="-1"></h2>
    <div id="answers" class="answers" aria-labelledby="prompt"></div>
    <div id="feedback" class="feedback" role="status" hidden></div>`;
  byId("questionMeta").textContent = question.type + " · 本關第 " + number + "／" + GAME.questionsPerStage + " 題 · 全程 " + (state.index + 1) + "／" + state.questions.length;
  byId("prompt").textContent = question.prompt;
  renderPassage(question);
  const buttons = question.order.map((original, position) => {
    const button = document.createElement("button");
    const letter = document.createElement("b");
    letter.textContent = "ABCD"[position];
    button.type = "button";
    button.className = "option";
    button.append(letter, document.createTextNode(question.options[original]));
    button.addEventListener("click", () => grade(question, original, buttons));
    byId("answers").append(button);
    return button;
  });
  focusHeading();
}

function grade(question, choice, buttons) {
  const stage = STAGES[state.stage];
  const correct = choice === question.answer;
  const lastQuestion = (state.index + 1) % GAME.questionsPerStage === 0;
  let status;
  state.answered++;
  if (correct) {
    const damage = Math.min(state.enemyHp, state.power);
    state.enemyHp -= damage;
    state.coins += GAME.coinsPerCorrect;
    state.correct++;
    status = damage > 0 ? "答對了！造成 " + damage + " 點傷害" : "答對了！怪物已被擊敗";
    status += "，獲得 " + GAME.coinsPerCorrect + " 枚金幣。";
  } else {
    const damage = Math.min(state.hp, stage.damage);
    state.hp -= damage;
    status = "答錯了，失去 " + damage + " HP。";
    if (state.hp === 0 && state.charms > 0) {
      state.charms--;
      state.hp = Math.min(GAME.maxHp, GAME.reviveHp);
      status += " 復活符已生效，恢復 " + state.hp + " HP。";
    }
  }

  buttons.forEach((button, index) => {
    const option = question.order[index];
    button.disabled = true;
    if (option === question.answer) button.classList.add("correct");
    if (option === choice && !correct) button.classList.add("wrong");
  });

  renderArena();
  const hit = correct ? byId("enemy") : panel.ownerDocument.querySelector(".diver");
  if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    hit.animate(
      [{ filter: "brightness(1)" }, { filter: "brightness(1.65)" }, { filter: "brightness(1)" }],
      { duration: 320 }
    );
  }
  const feedback = byId("feedback");
  feedback.hidden = false;
  const verdict = document.createElement("p");
  verdict.className = correct ? "correct" : "wrong";
  verdict.textContent = status;
  const explanation = document.createElement("p");
  const letter = "ABCD"[question.order.indexOf(question.answer)];
  explanation.textContent = "正解 " + letter + "．" + question.options[question.answer] + "。 " + question.explanation;
  feedback.append(verdict, explanation);
  if (question.vocab) {
    const details = document.createElement("details");
    const summary = document.createElement("summary");
    const vocab = document.createElement("div");
    summary.textContent = "中越詞彙";
    vocab.className = "vocab";
    vocab.textContent = question.vocab;
    details.append(summary, vocab);
    feedback.append(details);
  }

  if (state.hp === 0 || (lastQuestion && state.enemyHp > 0)) {
    state.defeatedBy = state.hp === 0 ? "生命值已耗盡。" : "本關題目已答完，" + stage.name + "仍有生命值。";
    action("查看成績", renderResults);
  } else if (lastQuestion) {
    action("前往補給站", () => {
      state.cleared++;
      if (state.cleared === STAGES.length) window.dispatchEvent(new Event('adventure-complete'));
      renderShop();
    });
  } else {
    action("下一題", () => {
      state.index++;
      renderQuestion();
    });
  }
  verdict.tabIndex = -1;
  verdict.focus();
}

function itemDescription(key) {
  if (key === "potion") return "立即回復 " + ITEMS.potion.amount + " HP，上限 " + GAME.maxHp + " HP。";
  if (key === "crystal") return "接下來每次攻擊增加 " + ITEMS.crystal.amount + " 點傷害。";
  return "生命值歸零時自動消耗一張，回復 " + GAME.reviveHp + " HP。";
}

function renderShop(message = "", focusItem = "") {
  state.mode = "shop";
  renderArena();
  panel.innerHTML = `
    <p class="eyebrow">已完成 ${state.cleared}／${STAGES.length} 關</p>
    <h2 tabindex="-1">星際補給站</h2>
    <p>用金幣購買道具，或直接繼續。</p>
    <div class="stock" id="stock"></div>
    <p class="receipt" role="status" id="receipt" tabindex="-1"></p>`;
  byId("receipt").textContent = message;
  Object.entries(ITEMS).forEach(([key, item]) => {
    const card = document.createElement("article");
    card.className = "item";
    card.innerHTML = `
      <img src="assets/items/${key}.png" alt="">
      <div><h3>${item.name}</h3><p>${itemDescription(key)}</p></div>
      <button type="button" class="buy" id="buy-${key}" aria-label="購買${item.name}">${item.price} 金幣</button>`;
    const buy = card.querySelector("button");
    const fullHp = key === "potion" && state.hp === GAME.maxHp;
    buy.disabled = state.coins < item.price || fullHp;
    if (fullHp) buy.textContent = "生命值已滿";
    buy.addEventListener("click", () => {
      state.coins -= item.price;
      if (key === "potion") state.hp = Math.min(GAME.maxHp, state.hp + item.amount);
      if (key === "crystal") state.power += item.amount;
      if (key === "charm") state.charms++;
      renderShop("已購買" + item.name + "。", key);
    });
    byId("stock").append(card);
  });

  const finalStage = state.cleared === STAGES.length;
  action(finalStage ? "查看最終成績" : "前往下一關", () => {
    if (finalStage) {
      renderResults();
      return;
    }
    state.mode = "battle";
    state.stage++;
    state.index++;
    state.enemyHp = STAGES[state.stage].hp;
    renderQuestion();
  });
  if (focusItem) {
    const button = byId("buy-" + focusItem);
    (button.disabled ? byId("receipt") : button).focus({ preventScroll: true });
  } else {
    focusHeading();
  }
}

function renderResults() {
  const won = state.cleared === STAGES.length;
  const accuracy = Math.round(100 * state.correct / state.answered);
  state.mode = "results";
  renderArena();
  panel.innerHTML = `
    <p class="eyebrow">試煉成績</p>
    <h2 tabindex="-1">${won ? "恭喜通過勇者試煉！" : "本次試煉結束"}</h2>
    <p>${won ? "五關挑戰全部完成。" : state.defeatedBy}</p>
    <dl class="score">
      <div><dt>通過關卡</dt><dd>${state.cleared}／${STAGES.length}</dd></div>
      <div><dt>答題進度</dt><dd>${state.answered}／${state.questions.length}</dd></div>
      <div><dt>答對題數</dt><dd>${state.correct}／${state.answered}</dd></div>
      <div><dt>已答題正確率</dt><dd>${accuracy}%</dd></div>
    </dl>`;
  action("重新挑戰", () => startGame("battle"));
  focusHeading();
}

startGame("intro");
