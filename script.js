"use strict";

const choices = {
  rock: { label: "ROCK", icon: "✊", beats: "scissors" },
  paper: { label: "PAPER", icon: "✋", beats: "rock" },
  scissors: { label: "SCISSORS", icon: "✌", beats: "paper" }
};

const gameState = {
  playerScore: 0,
  computerScore: 0,
  draws: 0,
  rounds: 0,
  mode: "unlimited",
  busy: false,
  soundEnabled: false,
  toastTimer: null,
  audioContext: null
};

const elements = {
  loadingScreen: document.querySelector("#loadingScreen"),
  landingScreen: document.querySelector("#landingScreen"),
  gameScreen: document.querySelector("#gameScreen"),
  startButton: document.querySelector("#startButton"),
  soundToggle: document.querySelector("#soundToggle"),
  soundLabel: document.querySelector("#soundLabel"),
  playerScore: document.querySelector("#playerScore"),
  computerScore: document.querySelector("#computerScore"),
  drawCount: document.querySelector("#drawCount"),
  totalRounds: document.querySelector("#totalRounds"),
  roundLabel: document.querySelector("#roundLabel"),
  battleStage: document.querySelector("#battleStage"),
  battleStatus: document.querySelector("#battleStatus"),
  battleResult: document.querySelector("#battleResult"),
  battleDetail: document.querySelector("#battleDetail"),
  playerToken: document.querySelector("#playerToken"),
  computerToken: document.querySelector("#computerToken"),
  confettiLayer: document.querySelector("#confettiLayer"),
  resetButton: document.querySelector("#resetButton"),
  toast: document.querySelector("#toast"),
  cursorGlow: document.querySelector("#cursorGlow")
};

const choiceButtons = [...document.querySelectorAll(".choice-card")];
const modeButtons = [...document.querySelectorAll(".mode-button")];
const outcomeLines = {
  win: ["Clean win. The arena is yours.", "Outplayed. Stay sharp.", "A perfect read."],
  lose: ["The machine got this one.", "A close call. Recalibrate.", "The arena pushes back."],
  draw: ["Great minds pick alike.", "Even match. Go again.", "Neither side gives an inch."]
};

function wait(duration) {
  return new Promise((resolve) => window.setTimeout(resolve, duration));
}

function playTone(frequency, duration = 0.11, type = "sine", volume = 0.035, delay = 0) {
  if (!gameState.soundEnabled) return;
  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    gameState.audioContext ||= new AudioContextClass();
    const context = gameState.audioContext;
    if (context.state === "suspended") context.resume();
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    const startAt = context.currentTime + delay;
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, startAt);
    gain.gain.setValueAtTime(volume, startAt);
    gain.gain.exponentialRampToValueAtTime(0.001, startAt + duration);
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start(startAt);
    oscillator.stop(startAt + duration);
  } catch (error) {
    showToast("Audio is unavailable in this browser.");
    gameState.soundEnabled = false;
    updateSoundButton();
  }
}

function playSound(kind) {
  const soundPatterns = {
    click: [[510, .055, "sine", .018]],
    select: [[420, .09, "triangle", .035], [620, .12, "sine", .025, .06]],
    reveal: [[330, .07, "sawtooth", .018], [480, .12, "triangle", .028, .12]],
    win: [[523, .16, "sine", .035], [659, .16, "sine", .035, .12], [784, .24, "sine", .04, .24]],
    lose: [[330, .19, "triangle", .03], [247, .27, "sine", .028, .15]],
    draw: [[440, .13, "sine", .03], [440, .15, "sine", .025, .16]]
  };
  (soundPatterns[kind] || []).forEach(([frequency, duration, type, volume, delay]) => {
    playTone(frequency, duration, type, volume, delay || 0);
  });
}

function updateSoundButton() {
  elements.soundToggle.setAttribute("aria-pressed", String(gameState.soundEnabled));
  elements.soundToggle.setAttribute("aria-label", gameState.soundEnabled ? "Turn sound off" : "Turn sound on");
  elements.soundLabel.textContent = gameState.soundEnabled ? "SOUND ON" : "SOUND OFF";
}

function showToast(message) {
  elements.toast.textContent = message;
  elements.toast.classList.add("is-visible");
  window.clearTimeout(gameState.toastTimer);
  gameState.toastTimer = window.setTimeout(() => elements.toast.classList.remove("is-visible"), 2600);
}

function setActiveScreen(screen) {
  const isGame = screen === "game";
  elements.landingScreen.classList.toggle("is-hidden", isGame);
  elements.gameScreen.classList.toggle("is-hidden", !isGame);
  if (isGame) {
    elements.gameScreen.setAttribute("tabindex", "-1");
    elements.gameScreen.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: "smooth" });
    choiceButtons[0].focus({ preventScroll: true });
  } else {
    elements.startButton.focus({ preventScroll: true });
  }
}

function getMatchTarget() {
  if (gameState.mode === "best3") return 2;
  if (gameState.mode === "best5") return 3;
  return Infinity;
}

function getComputerChoice() {
  const options = Object.keys(choices);
  return options[Math.floor(Math.random() * options.length)];
}

function getOutcome(playerChoice, computerChoice) {
  if (playerChoice === computerChoice) return "draw";
  return choices[playerChoice].beats === computerChoice ? "win" : "lose";
}

function setToken(token, choice) {
  token.querySelector(".token-symbol").textContent = choice ? choices[choice].icon : "?";
  token.classList.toggle("is-revealed", Boolean(choice));
}

function animateScore(element, value) {
  element.textContent = String(value);
  element.classList.remove("is-updated");
  void element.offsetWidth;
  element.classList.add("is-updated");
  window.setTimeout(() => element.classList.remove("is-updated"), 450);
}

function updateScoreboard() {
  animateScore(elements.playerScore, gameState.playerScore);
  animateScore(elements.computerScore, gameState.computerScore);
  elements.drawCount.textContent = String(gameState.draws);
  elements.totalRounds.textContent = String(gameState.rounds);
  elements.roundLabel.textContent = `ROUND ${String(gameState.rounds + 1).padStart(2, "0")}`;
}

function setRoundControlsDisabled(disabled) {
  elements.resetButton.disabled = disabled;
  modeButtons.forEach((button) => { button.disabled = disabled; });
}

function updateBattlePanel(outcome, playerChoice, computerChoice) {
  const resultCopy = {
    win: ["YOU WIN", "THE MACHINE DIDN'T STAND A CHANCE."],
    lose: ["YOU LOSE", "THE MACHINE TAKES THIS ROUND."],
    draw: ["IT'S A DRAW", "A PERFECTLY MATCHED PAIR."]
  };
  elements.battleStage.dataset.result = outcome;
  elements.battleStatus.textContent = outcome === "draw" ? "EVENLY MATCHED" : outcome === "win" ? "ROUND WON" : "ROUND LOST";
  elements.battleResult.textContent = resultCopy[outcome][0];
  elements.battleDetail.textContent = resultCopy[outcome][1];
  setToken(elements.playerToken, playerChoice);
  setToken(elements.computerToken, computerChoice);
  playSound(outcome);
}

function launchConfetti() {
  const colors = ["#70f0b0", "#67e6ec", "#a56bff", "#d9ff91", "#f4f5ff"];
  elements.confettiLayer.replaceChildren();
  for (let index = 0; index < 24; index += 1) {
    const piece = document.createElement("span");
    piece.className = "confetti-piece";
    piece.style.left = `${Math.random() * 100}%`;
    piece.style.background = colors[index % colors.length];
    piece.style.animationDelay = `${Math.random() * 0.35}s`;
    piece.style.transform = `rotate(${Math.random() * 180}deg)`;
    elements.confettiLayer.append(piece);
  }
  window.setTimeout(() => elements.confettiLayer.replaceChildren(), 1700);
}

function finishMatch() {
  const target = getMatchTarget();
  if (target === Infinity || (gameState.playerScore < target && gameState.computerScore < target)) return false;
  const playerWon = gameState.playerScore >= target;
  elements.battleStatus.textContent = "MATCH COMPLETE";
  elements.battleResult.textContent = playerWon ? "VICTORY" : "DEFEATED";
  elements.battleDetail.textContent = playerWon ? "Champion of the arena. Well played." : "The machine takes the match. Run it back?";
  elements.battleStage.dataset.result = playerWon ? "win" : "lose";
  elements.roundLabel.textContent = `ROUND ${String(gameState.rounds).padStart(2, "0")}`;
  if (playerWon) launchConfetti();
  choiceButtons.forEach((button) => { button.disabled = true; });
  showToast(playerWon ? "Match won. You rule the arena!" : "Match over. The machine takes it this time.");
  return true;
}

async function playRound(playerChoice) {
  if (gameState.busy) return;
  gameState.busy = true;
  setRoundControlsDisabled(true);
  choiceButtons.forEach((button) => {
    button.disabled = true;
    button.classList.toggle("is-selected", button.dataset.choice === playerChoice);
  });

  const computerChoice = getComputerChoice();
  const outcome = getOutcome(playerChoice, computerChoice);
  elements.battleStage.removeAttribute("data-result");
  elements.battleStatus.textContent = "LOCKED IN";
  elements.battleResult.textContent = "HERE WE GO";
  elements.battleDetail.textContent = "The machine is choosing...";
  setToken(elements.playerToken, playerChoice);
  setToken(elements.computerToken, null);
  elements.computerToken.classList.remove("is-revealed");
  elements.computerToken.classList.add("is-shaking");
  playSound("select");
  await wait(680);

  elements.battleStatus.textContent = "REVEALING";
  elements.battleResult.textContent = "3... 2... 1...";
  elements.battleDetail.textContent = "No turning back now.";
  playSound("reveal");
  await wait(580);

  elements.computerToken.classList.remove("is-shaking");
  setToken(elements.computerToken, computerChoice);
  gameState.rounds += 1;
  if (outcome === "win") gameState.playerScore += 1;
  else if (outcome === "lose") gameState.computerScore += 1;
  else gameState.draws += 1;
  updateScoreboard();
  updateBattlePanel(outcome, playerChoice, computerChoice);
  if (outcome === "win") launchConfetti();

  const matchFinished = finishMatch();
  if (!matchFinished) {
    const lines = outcomeLines[outcome];
    elements.battleDetail.textContent = lines[Math.floor(Math.random() * lines.length)];
    choiceButtons.forEach((button) => { button.disabled = false; });
  }
  gameState.busy = false;
  setRoundControlsDisabled(false);
}

function resetMatch(notify = false) {
  gameState.playerScore = 0;
  gameState.computerScore = 0;
  gameState.draws = 0;
  gameState.rounds = 0;
  gameState.busy = false;
  setRoundControlsDisabled(false);
  choiceButtons.forEach((button) => {
    button.disabled = false;
    button.classList.remove("is-selected");
  });
  elements.battleStage.removeAttribute("data-result");
  elements.battleStatus.textContent = "AWAITING YOUR MOVE";
  elements.battleResult.innerHTML = "PICK YOUR<br>WEAPON";
  elements.battleDetail.textContent = "The machine is watching.";
  elements.computerToken.classList.remove("is-shaking");
  setToken(elements.playerToken, null);
  setToken(elements.computerToken, null);
  elements.confettiLayer.replaceChildren();
  updateScoreboard();
  if (notify) {
    playSound("click");
    showToast("Fresh match. Make your move.");
  }
}

function selectMode(mode, button) {
  if (gameState.busy) return;
  gameState.mode = mode;
  modeButtons.forEach((modeButton) => {
    const active = modeButton === button;
    modeButton.classList.toggle("is-active", active);
    modeButton.setAttribute("aria-pressed", String(active));
  });
  resetMatch();
  playSound("click");
  const modeName = mode === "unlimited" ? "Unlimited mode" : mode === "best3" ? "Best of 3" : "Best of 5";
  showToast(`${modeName} selected.`);
}

function createRipple(button, event) {
  const bounds = button.getBoundingClientRect();
  const ripple = document.createElement("span");
  ripple.className = "ripple";
  ripple.style.left = `${event.clientX - bounds.left}px`;
  ripple.style.top = `${event.clientY - bounds.top}px`;
  button.append(ripple);
  window.setTimeout(() => ripple.remove(), 600);
}

elements.startButton.addEventListener("click", () => {
  playSound("click");
  setActiveScreen("game");
});

elements.soundToggle.addEventListener("click", () => {
  gameState.soundEnabled = !gameState.soundEnabled;
  updateSoundButton();
  if (gameState.soundEnabled) {
    playSound("click");
    showToast("Sound enabled.");
  } else {
    showToast("Sound muted.");
  }
});

choiceButtons.forEach((button) => {
  button.addEventListener("click", (event) => {
    createRipple(button, event);
    playRound(button.dataset.choice);
  });
  button.addEventListener("pointermove", (event) => {
    if (event.pointerType === "touch" || button.disabled) return;
    const bounds = button.getBoundingClientRect();
    const x = (event.clientX - bounds.left) / bounds.width;
    const y = (event.clientY - bounds.top) / bounds.height;
    button.style.setProperty("--tilt-x", `${(0.5 - y) * 7}deg`);
    button.style.setProperty("--tilt-y", `${(x - 0.5) * 8}deg`);
  });
  button.addEventListener("pointerleave", () => {
    button.style.setProperty("--tilt-x", "0deg");
    button.style.setProperty("--tilt-y", "0deg");
  });
});

modeButtons.forEach((button) => {
  button.addEventListener("click", () => selectMode(button.dataset.mode, button));
});

elements.resetButton.addEventListener("click", () => resetMatch(true));

document.addEventListener("keydown", (event) => {
  if (event.altKey || event.ctrlKey || event.metaKey || elements.gameScreen.classList.contains("is-hidden")) return;
  const keyChoices = { "1": "rock", "2": "paper", "3": "scissors" };
  const choice = keyChoices[event.key];
  if (!choice) return;
  const button = choiceButtons.find((choiceButton) => choiceButton.dataset.choice === choice);
  if (button && !button.disabled) {
    event.preventDefault();
    button.click();
  }
});

document.addEventListener("pointermove", (event) => {
  if (event.pointerType === "touch" || window.matchMedia("(pointer: coarse)").matches) return;
  document.body.classList.add("has-cursor");
  elements.cursorGlow.style.left = `${event.clientX}px`;
  elements.cursorGlow.style.top = `${event.clientY}px`;
});

document.addEventListener("pointerover", (event) => {
  if (event.target.closest("button, a")) elements.cursorGlow.classList.add("is-hovering");
});

document.addEventListener("pointerout", (event) => {
  if (event.target.closest("button, a")) elements.cursorGlow.classList.remove("is-hovering");
});

document.querySelector("#currentYear").textContent = String(new Date().getFullYear());
updateScoreboard();
window.setTimeout(() => elements.loadingScreen.classList.add("is-done"), 650);
window.setTimeout(() => elements.loadingScreen.remove(), 1400);
