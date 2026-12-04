const get = id => document.getElementById(id);
const endpoint = document.querySelector('meta[name="offerpilot-api"]').content;
const controls = Array.from(document.querySelectorAll('form button, #finish-interview'));
const status = get('status');
let token = '';
let busy = false;
let interview;

function statusMessage(text, error = false) {
  status.textContent = text;
  status.toggleAttribute('data-error', error);
}

async function request(path, data, authorized = true) {
  const headers = { 'Content-Type': 'application/json' };
  if (authorized) headers.Authorization = 'Bearer ' + token;
  const response = await fetch(endpoint + path, {
    method: 'POST', credentials: 'omit', headers,
    body: JSON.stringify(data), signal: AbortSignal.timeout(85000)
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || '服务暂时不可用，请重试。');
  return result;
}

async function run(label, operation) {
  if (busy) return;
  busy = true;
  controls.forEach(control => { control.disabled = true; });
  statusMessage(label);
  try {
    if (!token) token = (await request('/api/session', {}, false)).token;
    await operation();
    statusMessage('');
  } catch (error) {
    const description = error instanceof TypeError || error.name === 'TimeoutError' || error instanceof SyntaxError
      ? '在线体验暂时连不上。请稍后重试，已输入的内容仍在。' : error.message;
    statusMessage(description, true);
  } finally {
    busy = false;
    controls.forEach(control => { control.disabled = false; });
  }
}

function selectPanel() {
  const inInterview = location.hash === '#interview';
  get('chat-panel').hidden = inInterview;
  get('interview-panel').hidden = !inInterview;
  get('chat-nav').setAttribute('aria-current', inInterview ? 'false' : 'page');
  get('interview-nav').setAttribute('aria-current', inInterview ? 'page' : 'false');
}

function appendTurn(history, self, label, content) {
  const item = document.createElement('li');
  item.dataset.speaker = self ? 'self' : 'assistant';
  const speaker = document.createElement('strong');
  speaker.textContent = label;
  const message = document.createElement('p');
  message.textContent = content;
  item.append(speaker, message);
  history.append(item);
}

function showInterview(data) {
  interview = data;
  const history = get('interview-history');
  history.replaceChildren();
  data.turns.forEach(turn => {
    const self = turn.role === 'candidate';
    appendTurn(history, self, self ? '你' : '面试官', turn.text);
  });
  get('progress').hidden = false;
  get('progress').textContent = `${data.role} · 已答 ${data.answered} / ${data.limit} 题`;
  get('start-form').hidden = !data.report;
  get('start-interview').textContent = '开始新面试';
  get('answer-form').hidden = Boolean(data.report) || data.answered >= data.limit;
  get('finish-interview').hidden = Boolean(data.report) || data.answered < 1;
  get('report').hidden = !data.report;
  if (data.report) {
    for (const key of ['strength', 'evidence', 'priority']) {
      get('report-' + key).textContent = data.report[key];
    }
  }
}

get('chat-form').addEventListener('submit', event => {
  event.preventDefault();
  const input = get('chat-input');
  const text = input.value.trim();
  if (!text) return;
  run('AI 正在回复…', async () => {
    const data = await request('/api/chat', { text });
    const history = get('chat-history');
    appendTurn(history, true, '你', text);
    appendTurn(history, false, 'OfferPilot', data.reply);
    if (input.value.trim() === text) input.value = '';
    if (!get('chat-panel').hidden) input.focus();
  });
});

get('start-form').addEventListener('submit', event => {
  event.preventDefault();
  run('面试官正在准备第一题…', async () => {
    showInterview(await request('/api/interview/start', { role: get('role').value }));
    get('answer-input').value = '';
    if (!get('interview-panel').hidden) get('answer-input').focus();
  });
});

get('answer-form').addEventListener('submit', event => {
  event.preventDefault();
  const input = get('answer-input');
  const text = input.value.trim();
  if (!text) return;
  run('面试官正在处理回答…', async () => {
    showInterview(await request('/api/interview/answer', { text }));
    if (input.value.trim() === text) input.value = '';
    if (!get('interview-panel').hidden) {
      if (interview.answered >= interview.limit) get('finish-interview').focus();
      else input.focus();
    }
  });
});

get('finish-interview').addEventListener('click', () => {
  run('AI 正在整理本场复盘…', async () => {
    showInterview(await request('/api/interview/finish', {}));
    if (!get('interview-panel').hidden) get('report-title').scrollIntoView({ block: 'nearest' });
  });
});

window.addEventListener('hashchange', selectPanel);
selectPanel();
