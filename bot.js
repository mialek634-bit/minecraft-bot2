import mineflayer from 'mineflayer';

const HOST = 'HardzikSMP2117.aternos.me';
const PORT = 25565;
const USERNAME = 'bottoja73246';

const VERSIONS_TO_TRY = ['1.21.11', '1.21.4', '1.21.1', '1.20.4', '1.20.1', '1.19.4', '1.18.2'];
let currentVersionIndex = 0;
let connectedVersion = null;
let throttled = false;

let bot;
let reconnectTimeout;
let jumpInterval;

function createBot() {
  const version = connectedVersion || VERSIONS_TO_TRY[currentVersionIndex % VERSIONS_TO_TRY.length];
  console.log(`[Bot] Łączę się z ${HOST}:${PORT} jako ${USERNAME} (wersja: ${version})...`);

  bot = mineflayer.createBot({
    host: HOST,
    port: PORT,
    username: USERNAME,
    version,
    auth: 'offline',
    hideErrors: false,
  });

  bot.on('login', () => {
    connectedVersion = version;
    console.log(`[Bot] Zalogowano jako ${USERNAME} na wersji ${version}!`);
  });

  bot.on('spawn', () => {
    console.log('[Bot] Bot pojawił się na serwerze. Zaczynam skakać (anti-AFK)...');
    startJumping();
  });

  bot.on('chat', (username, message) => {
    if (username === USERNAME) return;
    console.log(`[Chat] <${username}> ${message}`);

    if (message === '!status') {
      bot.chat('Cześć! Jestem aktywny i skaczę :)');
    }
    if (message === '!skocz') {
      bot.setControlState('jump', true);
      setTimeout(() => bot.setControlState('jump', false), 500);
      bot.chat('Skok!');
    }
    if (message === '!pozycja') {
      const pos = bot.entity.position;
      bot.chat(`Jestem na: X=${Math.floor(pos.x)}, Y=${Math.floor(pos.y)}, Z=${Math.floor(pos.z)}`);
    }
  });

  bot.on('kicked', (reason) => {
    console.log(`[Bot] Wyrzucono z serwera: ${reason}`);
    stopJumping();
    const reasonStr = JSON.stringify(reason);
    if (reasonStr.includes('throttled') || reasonStr.includes('wait')) {
      console.log('[Bot] Serwer blokuje szybkie połączenia. Czekam 60 sekund...');
      throttled = true;
      scheduleReconnect(60000);
    } else if (reasonStr.includes('incompatible') || reasonStr.includes('Failed to decode') || reasonStr.includes('DecoderException') || reasonStr.includes('Outdated')) {
      tryNextVersion();
    } else {
      scheduleReconnect(15000);
    }
  });

  bot.on('error', (err) => {
    console.log(`[Bot] Błąd połączenia: ${err.message}`);
    stopJumping();
    if (err.message.includes('Failed to decode') || err.message.includes('version')) {
      tryNextVersion();
    } else {
      scheduleReconnect(15000);
    }
  });

  bot.on('end', (reason) => {
    console.log(`[Bot] Połączenie zakończone: ${reason}`);
    stopJumping();
    if (throttled) {
      throttled = false;
      return;
    }
    if (reason === 'differentVersionError') {
      tryNextVersion();
    } else {
      scheduleReconnect(15000);
    }
  });
}

function tryNextVersion() {
  connectedVersion = null;
  currentVersionIndex++;
  if (currentVersionIndex >= VERSIONS_TO_TRY.length) {
    currentVersionIndex = 0;
    console.log('[Bot] Wypróbowano wszystkie wersje. Próbuję od nowa za 30 sekund...');
    scheduleReconnect(30000);
  } else {
    const next = VERSIONS_TO_TRY[currentVersionIndex];
    console.log(`[Bot] Próbuję wersji ${next}...`);
    scheduleReconnect(3000);
  }
}

function startJumping() {
  stopJumping();
  jumpInterval = setInterval(() => {
    if (bot && bot.entity) {
      bot.setControlState('jump', true);
      setTimeout(() => {
        if (bot && bot.entity) {
          bot.setControlState('jump', false);
        }
      }, 400);
    }
  }, 5000);
  console.log('[Bot] Skakanie co 5 sekund włączone.');
}

function stopJumping() {
  if (jumpInterval) {
    clearInterval(jumpInterval);
    jumpInterval = null;
  }
}

function scheduleReconnect(delay = 15000) {
  if (reconnectTimeout) {
    clearTimeout(reconnectTimeout);
  }
  console.log(`[Bot] Ponowne połączenie za ${delay / 1000} sekund...`);
  reconnectTimeout = setTimeout(() => {
    createBot();
  }, delay);
}

createBot();
