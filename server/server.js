// ============================================================
//  USTARA Barbershop — бэкенд + админ-панель
//  Запуск:  npm install  →  npm start
//  Сайт:    http://localhost:3000
//  Админка: http://localhost:3000/admin
// ============================================================
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// ---------- Настройки ----------
// На Render порт и пароль задаются через переменные окружения (Environment).
const PORT = process.env.PORT || 3000;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'change-me'; // задайте ADMIN_PASSWORD в Render → Environment (и локально при желании)
const SITE_DIR = path.join(__dirname, '..');  // папка с index.html
const DB_FILE = path.join(__dirname, 'bookings.json');

// ---------- Простое хранилище в JSON-файле ----------
function readBookings() {
  try {
    return JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
  } catch {
    return [];
  }
}
function writeBookings(list) {
  fs.writeFileSync(DB_FILE, JSON.stringify(list, null, 2), 'utf8');
}

const app = express();
app.use(express.json());

// ---------- Проверка пароля админа ----------
function adminOnly(req, res, next) {
  const key = req.get('x-admin-key');
  if (key !== ADMIN_PASSWORD) return res.status(401).json({ error: 'Неверный пароль' });
  next();
}

// ---------- API: клиент оставляет заявку ----------
app.post('/api/booking', (req, res) => {
  const { name = '', phone = '', service = '', date = '' } = req.body || {};
  if (name.trim().length < 2 || phone.replace(/\D/g, '').length < 9) {
    return res.status(400).json({ error: 'Укажите имя и телефон' });
  }
  const list = readBookings();
  const booking = {
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    name: String(name).trim().slice(0, 80),
    phone: String(phone).trim().slice(0, 30),
    service: String(service).slice(0, 80),
    date: String(date).slice(0, 20),
    status: 'new',
    createdAt: new Date().toISOString(),
  };
  list.unshift(booking);
  writeBookings(list);
  res.json({ ok: true });
});

// ---------- API: админ смотрит заявки ----------
app.get('/api/bookings', adminOnly, (req, res) => {
  res.json(readBookings());
});

// ---------- API: админ меняет статус ----------
app.patch('/api/bookings/:id', adminOnly, (req, res) => {
  const list = readBookings();
  const b = list.find((x) => x.id === req.params.id);
  if (!b) return res.status(404).json({ error: 'Не найдено' });
  if (['new', 'called', 'done'].includes(req.body.status)) b.status = req.body.status;
  writeBookings(list);
  res.json({ ok: true });
});

// ---------- API: админ удаляет заявку ----------
app.delete('/api/bookings/:id', adminOnly, (req, res) => {
  writeBookings(readBookings().filter((x) => x.id !== req.params.id));
  res.json({ ok: true });
});

// ---------- Админ-панель ----------
app.get('/admin', (req, res) => res.sendFile(path.join(__dirname, 'admin.html')));

// ---------- Отдаём сам сайт ----------
app.use(express.static(SITE_DIR));

app.listen(PORT, () => {
  console.log('────────────────────────────────────────');
  console.log('  USTARA Barbershop запущен');
  console.log('  Сайт:    http://localhost:' + PORT);
  console.log('  Админка: http://localhost:' + PORT + '/admin');
  console.log('  Пароль админки: ' + ADMIN_PASSWORD);
  console.log('────────────────────────────────────────');
});
