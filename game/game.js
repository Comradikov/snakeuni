const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');
const scoreText = document.getElementById('score');
const bestText = document.getElementById('best');
const levelText = document.getElementById('level');
const bonusText = document.getElementById('bonus');
const statusText = document.getElementById('status');
const pauseButton = document.getElementById('pause');
const color = document.getElementById('color');
const skinDialog = document.getElementById('skin-dialog');
const paidSkins = [
  {name: 'Кислота', price: 150, body: '#aaff00', stripe: '#e2ff64', head: '#eeffad'},
  {name: 'Плазма', price: 200, body: '#ff3ba7', stripe: '#ab68ff', head: '#ffb2e0'},
  {name: 'Электро', price: 250, body: '#12ddff', stripe: '#4080ff', head: '#acffff'}
];
const size = 20;
const cell = canvas.width / size;
const events = ['Двойные очки', 'Замедление'];
const directions = {
  ArrowUp: [0, -1], ArrowDown: [0, 1],
  ArrowLeft: [-1, 0], ArrowRight: [1, 0],
  KeyW: [0, -1], KeyS: [0, 1], KeyA: [-1, 0], KeyD: [1, 0]
};
let snake, direction, food, score, elapsed;
let obstacles, bonus, bonusUntil, apples;
let best = 0;
try { best = Math.max(0, Number(localStorage.getItem('snake-best')) || 0); } catch {}
bestText.textContent = best;
let running = false;
let paused = false;
let turned = false;
let timer;

function freeCell(minDistance = 0) {
  const free = [];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (!snake.some(part => part.x === x && part.y === y) &&
          !obstacles.some(block => block.x === x && block.y === y) &&
          !(food && food.x === x && food.y === y) &&
          !(bonus && bonus.x === x && bonus.y === y) &&
          Math.min(Math.abs(x - snake[0].x), size - Math.abs(x - snake[0].x)) +
          Math.min(Math.abs(y - snake[0].y), size - Math.abs(y - snake[0].y)) >= minDistance) {
        free.push({x, y});
      }
    }
  }
  return free[Math.floor(Math.random() * free.length)];
}

function level() {
  return Math.floor(score / 10) + 1;
}

function addObstacles() {
  const count = Math.min(12, level() - 1);
  while (obstacles.length < count && snake.length + obstacles.length < size * size - 4) {
    const block = freeCell(5);
    if (!block) break;
    obstacles.push(block);
  }
}

function currentEvent() {
  if (elapsed < 20000 || elapsed % 20000 >= 8000) return -1;
  return (Math.floor(elapsed / 20000) - 1) % events.length;
}

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#1e1e1e';
  for (let i = 1; i < size; i++) {
    ctx.fillRect(i * cell, 0, 1, canvas.height);
    ctx.fillRect(0, i * cell, canvas.width, 1);
  }
  ctx.fillStyle = '#565d60';
  for (const block of obstacles) {
    ctx.fillRect(block.x * cell + 1, block.y * cell + 1, cell - 2, cell - 2);
  }
  ctx.fillStyle = '#de6145';
  if (food) ctx.fillRect(food.x * cell + 2, food.y * cell + 2, cell - 4, cell - 4);
  if (bonus) {
    const x = bonus.x * cell, y = bonus.y * cell;
    ctx.fillStyle = '#c9c2b4';
    ctx.fillRect(x + 2, y + 2, cell - 4, cell - 4);
    ctx.fillStyle = '#343d41';
    ctx.fillRect(x + 5, y + 9, 10, 2);
    ctx.fillRect(x + 9, y + 5, 2, 10);
  }
  ctx.fillStyle = color.value;
  for (const part of snake) {
    ctx.fillRect(part.x * cell + 1, part.y * cell + 1, cell - 2, cell - 2);
  }
  ctx.fillStyle = '#101315';
  const head = snake[0];
  for (const side of [-1, 1]) {
    const x = head.x * cell + 9 + direction[0] * 5 + (direction[1] ? side * 4 : 0);
    const y = head.y * cell + 9 + direction[1] * 5 + (direction[0] ? side * 4 : 0);
    ctx.fillRect(x, y, 3, 3);
  }
}

function showStatus() {
  bonusText.textContent = bonus
    ? 'Золотое яблоко: ' + Math.ceil((bonusUntil - elapsed) / 1000) + ' с (+5 очков)'
    : 'До золотого яблока: ' + (5 - apples % 5) + ' обычных яблок';
  if (paused) {
    statusText.textContent = 'Пауза';
    return;
  }
  const event = currentEvent();
  statusText.textContent = event === -1
    ? 'До события: ' + Math.ceil((20000 - elapsed % 20000) / 1000) + ' с'
    : events[event] + ': ' + Math.ceil((8000 - elapsed % 20000) / 1000) + ' с';
}

function schedule() {
  const speed = Math.max(75, 150 - (level() - 1) * 10);
  const delay = currentEvent() === 1 ? speed * 1.6 : speed;
  timer = setTimeout(() => tick(delay), delay);
}

function finish(message) {
  running = false;
  clearTimeout(timer);
  pauseButton.disabled = true;
  statusText.textContent = message;
  bonusText.textContent = '';
}

function tick(delay) {
  if (!running || paused) return;
  turned = false;
  const event = currentEvent();
  const head = {
    x: (snake[0].x + direction[0] + size) % size,
    y: (snake[0].y + direction[1] + size) % size
  };
  const eating = head.x === food.x && head.y === food.y;
  const takingBonus = bonus && head.x === bonus.x && head.y === bonus.y;
  const body = eating || takingBonus ? snake : snake.slice(0, -1);
  if (body.some(part => part.x === head.x && part.y === head.y) ||
      obstacles.some(block => block.x === head.x && block.y === head.y)) {
    finish('Игра окончена. Счёт: ' + score);
    return;
  }
  snake.unshift(head);
  if (eating || takingBonus) {
    score += takingBonus ? 5 : (event === 0 ? 2 : 1);
    if (takingBonus) bonus = null;
    if (eating) apples++;
    scoreText.textContent = score;
    levelText.textContent = level();
    if (score > best) {
      best = score;
      bestText.textContent = best;
      try { localStorage.setItem('snake-best', best); } catch {}
    }
  } else {
    snake.pop();
  }
  if (eating) {
    food = freeCell();
    if (!food && bonus) {
      bonus = null;
      food = freeCell();
    }
    if (!food) {
      draw();
      finish('Победа! Счёт: ' + score);
      return;
    }
    if (apples % 5 === 0 && !bonus) {
      bonus = freeCell();
      bonusUntil = elapsed + delay + 6000;
    }
  }
  if (eating || takingBonus) addObstacles();
  elapsed += delay;
  if (bonus && elapsed >= bonusUntil) bonus = null;
  draw();
  showStatus();
  schedule();
}

function reset() {
  clearTimeout(timer);
  snake = [{x: 8, y: 10}, {x: 7, y: 10}, {x: 6, y: 10}];
  direction = [1, 0];
  score = 0;
  elapsed = 0;
  obstacles = [];
  bonus = null;
  bonusUntil = 0;
  apples = 0;
  paused = false;
  turned = false;
  food = null;
  food = freeCell();
  scoreText.textContent = 0;
  levelText.textContent = 1;
  bonusText.textContent = '';
  pauseButton.textContent = 'Пауза';
  draw();
}

function start() {
  reset();
  running = true;
  pauseButton.disabled = false;
  showStatus();
  schedule();
}

function pause() {
  if (!running) return;
  paused = !paused;
  clearTimeout(timer);
  pauseButton.textContent = paused ? 'Продолжить' : 'Пауза';
  showStatus();
  if (!paused) schedule();
}

document.addEventListener('keydown', event => {
  if (skinDialog.open || event.target.tagName === 'SELECT' || event.target.tagName === 'INPUT') return;
  const next = directions[event.code];
  if (next) {
    event.preventDefault();
    if (!running || paused || turned) return;
    if (next[0] === -direction[0] && next[1] === -direction[1]) return;
    if (next[0] === direction[0] && next[1] === direction[1]) return;
    direction = next;
    turned = true;
  } else if (event.code === 'Space' && event.target.tagName !== 'BUTTON') {
    event.preventDefault();
    if (!event.repeat) pause();
  }
});

document.getElementById('start').onclick = start;
pauseButton.onclick = pause;
color.onchange = draw;

const donationAddress = document.getElementById('donation-address');
const copyStatus = document.getElementById('copy-status');
document.getElementById('copy-address').onclick = async () => {
  try {
    await navigator.clipboard.writeText(donationAddress.value);
    copyStatus.textContent = 'Адрес скопирован.';
  } catch {
    donationAddress.focus();
    donationAddress.select();
    copyStatus.textContent = 'Адрес выделен. Скопируй его вручную.';
  }
};

function skinSample(element, skin) {
  element.style.setProperty('--body', skin.body);
  element.style.setProperty('--stripe', skin.stripe);
  element.style.setProperty('--head', skin.head);
  element.innerHTML = '<i></i>'.repeat(5);
}

for (const skin of paidSkins) {
  const button = document.createElement('button');
  button.className = 'skin';
  button.setAttribute('aria-label', 'Посмотреть скин ' + skin.name + ', ' + skin.price + ' рублей');
  const sample = document.createElement('span');
  sample.className = 'sample';
  sample.setAttribute('aria-hidden', 'true');
  skinSample(sample, skin);
  const name = document.createElement('strong');
  name.textContent = skin.name;
  const price = document.createElement('small');
  price.textContent = skin.price + ' ₽';
  button.append(sample, name, price);
  button.onclick = () => {
    if (running && !paused) pause();
    document.getElementById('skin-name').textContent = skin.name;
    document.getElementById('skin-info').textContent = skin.price + ' ₽ · Только внешний вид, без бонусов.';
    skinSample(document.getElementById('skin-preview'), skin);
    skinDialog.showModal();
  };
  document.getElementById('skin-list').append(button);
}
document.getElementById('close-skin').onclick = () => skinDialog.close();

document.addEventListener('visibilitychange', () => {
  if (document.hidden && running && !paused) pause();
});
reset();
