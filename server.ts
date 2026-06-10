import express from 'express';
import path from 'path';
import fs from 'fs';
import { createServer as createViteServer } from 'vite';
import nodemailer from 'nodemailer';
import dotenv from 'dotenv';

// Load primary .env profile
dotenv.config();

// Automatic developer fallback setup for local devices
if (!process.env.SMTP_USER) {
  const examplePath = path.join(process.cwd(), '.env.example');
  if (fs.existsSync(examplePath)) {
    console.log('[System Initialization] SMTP keys missing in standard .env, attempting automatic loading from .env.example fallback.');
    dotenv.config({ path: examplePath });
  }
}

const app = express();
const PORT = 3000;

app.use((req, res, next) => {
  try {
    fs.appendFileSync(
      path.join(process.cwd(), 'server-requests.log'),
      `[${new Date().toISOString()}] ${req.method} ${req.url} - Headers: ${JSON.stringify(req.headers)}\n`,
      'utf-8'
    );
  } catch (err) {
    console.error('Logging error:', err);
  }
  next();
});

app.use(express.json());

// Enable CORS for cross-platform and mobile webviews running Capacitor
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization');
  if (req.method === 'OPTIONS') {
    res.sendStatus(200);
  } else {
    next();
  }
});

const DATABASE_FILE = path.join(process.cwd(), 'local-db.db');

function readDatabase() {
  try {
    const OLD_DATABASE_FILE = path.join(process.cwd(), 'local-db.json');
    if (!fs.existsSync(DATABASE_FILE)) {
      if (fs.existsSync(OLD_DATABASE_FILE)) {
        console.log('[Database Migration] Found legacy local-db.json. Migrating to new local-db.db structure...');
        try {
          const content = fs.readFileSync(OLD_DATABASE_FILE, 'utf-8');
          fs.writeFileSync(DATABASE_FILE, content, 'utf-8');
          // Rename the old file to .json.backup to complete standard migration
          fs.renameSync(OLD_DATABASE_FILE, OLD_DATABASE_FILE + '.backup');
          console.log('[Database Migration] Migration successfully completed!');
        } catch (migErr) {
          console.error('[Database Migration] Migration error:', migErr);
        }
      } else {
        const initialDb = {
          members: [
            { id: 'admin', uniqueId: 'ADM77123', name: 'System Admin', email: 'admin@system.internal', role: 'super_admin', status: 'active', joinDate: '2026-05-01', avatarColor: 'bg-slate-900', initials: 'SA', password: 'default123' },
          ],
          groups: [],
          memberships: [],
          expenses: [],
          settlements: [],
          invitations: [],
          paymentConfirmations: [],
          historicalSettlements: [],
          activityLogs: [
            {
              id: 'log_seed_1',
              timestamp: '2026-06-01T09:12:00Z',
              userId: 'system',
              userName: 'System Sentinel',
              action: 'Role-Based Access Control initialized. Permissions enforcement active with local file DB.',
              category: 'security',
            }
          ]
        };
        fs.writeFileSync(DATABASE_FILE, JSON.stringify(initialDb, null, 2), 'utf-8');
        return initialDb;
      }
    }
    const content = fs.readFileSync(DATABASE_FILE, 'utf-8');
    return JSON.parse(content);
  } catch (error) {
    console.error('Error reading local file database:', error);
    return {};
  }
}

function writeDatabase(data: any) {
  try {
    const tempFile = DATABASE_FILE + '.tmp';
    fs.writeFileSync(tempFile, JSON.stringify(data, null, 2), 'utf-8');
    fs.renameSync(tempFile, DATABASE_FILE);
    return true;
  } catch (error) {
    console.error('Error writing local file database:', error);
    return false;
  }
}

// REST API for Local file database
app.get('/api/db', (req, res) => {
  const dbContent = readDatabase();
  // Provide standard .env variables as default values for prefilling the UI
  dbContent.smtpDefaults = {
    host: process.env.SMTP_HOST ? process.env.SMTP_HOST.replace(/^["']|["']$/g, '').trim() : 'smtp.gmail.com',
    port: process.env.SMTP_PORT ? process.env.SMTP_PORT.replace(/^["']|["']$/g, '').trim() : '587',
    user: process.env.SMTP_USER ? process.env.SMTP_USER.replace(/^["']|["']$/g, '').trim() : '',
    pass: process.env.SMTP_PASS ? process.env.SMTP_PASS.replace(/^["']|["']$/g, '').trim() : '',
    from: process.env.SMTP_FROM ? process.env.SMTP_FROM.replace(/^["']|["']$/g, '').trim() : 'American System <verification@americansystem.us>'
  };
  res.json(dbContent);
});

app.post('/api/db/update', (req, res) => {
  const incomingUpdates = req.body;
  const currentDb = readDatabase();
  const updatedDb = { ...currentDb, ...incomingUpdates };
  
  const success = writeDatabase(updatedDb);
  if (success) {
    res.json({ success: true, db: updatedDb });
  } else {
    res.status(500).json({ success: false, error: 'Failed to write updates to local database' });
  }
});

app.post('/api/db/log-activity', (req, res) => {
  const entry = req.body;
  if (!entry || !entry.id) {
    res.status(400).json({ success: false, error: 'Invalid log entry' });
    return;
  }
  const currentDb = readDatabase();
  const logs = currentDb.activityLogs || [];
  const updatedLogs = [entry, ...logs].slice(0, 100);
  currentDb.activityLogs = updatedLogs;
  
  const success = writeDatabase(currentDb);
  if (success) {
    res.json({ success: true });
  } else {
    res.status(500).json({ success: false, error: 'Failed to write activity log entry' });
  }
});

const BACKUPS_DIR = path.join(process.cwd(), 'backups');

app.get('/api/db/backups', (req, res) => {
  try {
    if (!fs.existsSync(BACKUPS_DIR)) {
      res.json([]);
      return;
    }
    const folders = fs.readdirSync(BACKUPS_DIR);
    const backups = [];
    for (const folder of folders) {
      const folderPath = path.join(BACKUPS_DIR, folder);
      const metadataPath = path.join(folderPath, 'backup-metadata.json');
      const dbPath = path.join(folderPath, 'local-db.db');
      if (fs.existsSync(metadataPath) && fs.existsSync(dbPath)) {
        try {
          const metaContent = fs.readFileSync(metadataPath, 'utf-8');
          backups.push(JSON.parse(metaContent));
        } catch (e) {
          const stats = fs.statSync(dbPath);
          backups.push({
            id: folder,
            name: `Backup - ${folder}`,
            timestamp: stats.mtime.toISOString(),
            membersCount: 0,
            groupsCount: 0,
            expensesCount: 0,
            settlementsCount: 0
          });
        }
      }
    }
    backups.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
    res.json(backups);
  } catch (error) {
    console.error('Error fetching backups list:', error);
    res.status(500).json({ error: 'Failed to retrieve database backups list' });
  }
});

app.post('/api/db/backup', (req, res) => {
  try {
    if (!fs.existsSync(BACKUPS_DIR)) {
      fs.mkdirSync(BACKUPS_DIR, { recursive: true });
    }
    const currentDb = readDatabase();
    
    const timestamp = new Date().toISOString();
    const folderName = `backup_${timestamp.replace(/[:.]/g, '-')}`;
    const targetFolder = path.join(BACKUPS_DIR, folderName);
    fs.mkdirSync(targetFolder, { recursive: true });
    
    const targetDbFile = path.join(targetFolder, 'local-db.db');
    fs.writeFileSync(targetDbFile, JSON.stringify(currentDb, null, 2), 'utf-8');
    
    const metadata = {
      id: folderName,
      name: `Backup (${new Date().toLocaleString()})`,
      timestamp,
      membersCount: currentDb.members ? currentDb.members.length : 0,
      groupsCount: currentDb.groups ? currentDb.groups.length : 0,
      expensesCount: currentDb.expenses ? currentDb.expenses.length : 0,
      settlementsCount: currentDb.settlements ? currentDb.settlements.length : 0
    };
    fs.writeFileSync(path.join(targetFolder, 'backup-metadata.json'), JSON.stringify(metadata, null, 2), 'utf-8');
    
    const logId = 'log_backup_' + Math.floor(Math.random() * 10000000);
    const backupLog = {
      id: logId,
      timestamp,
      userId: 'system',
      userName: 'System Admin',
      action: `Created database backup folder: backups/${folderName}`,
      category: 'security'
    };
    const logs = currentDb.activityLogs || [];
    currentDb.activityLogs = [backupLog, ...logs].slice(0, 100);
    writeDatabase(currentDb);
    
    res.json({ success: true, backup: metadata });
  } catch (error) {
    console.error('Error creating database backup:', error);
    res.status(500).json({ error: 'Failed to create database backup' });
  }
});

app.post('/api/db/restore', (req, res) => {
  const { backupId } = req.body;
  if (!backupId) {
    res.status(400).json({ error: 'Missing backupId' });
    return;
  }
  try {
    const backupDbPath = path.join(BACKUPS_DIR, backupId, 'local-db.db');
    if (!fs.existsSync(backupDbPath)) {
      res.status(404).json({ error: 'Backup not found' });
      return;
    }
    
    const dbContent = fs.readFileSync(backupDbPath, 'utf-8');
    const parsedDb = JSON.parse(dbContent);
    
    const logId = 'log_restore_' + Math.floor(Math.random() * 10000000);
    const restoreTime = new Date().toISOString();
    const restoreLog = {
      id: logId,
      timestamp: restoreTime,
      userId: 'system',
      userName: 'System Admin',
      action: `Restored database backup folder from backups/${backupId}`,
      category: 'security'
    };
    const logs = parsedDb.activityLogs || [];
    parsedDb.activityLogs = [restoreLog, ...logs].slice(0, 100);
    
    const success = writeDatabase(parsedDb);
    if (success) {
      res.json({ success: true, db: parsedDb });
    } else {
      res.status(500).json({ error: 'Failed to restore database from backup' });
    }
  } catch (error) {
    console.error('Error restoring database backup:', error);
    res.status(500).json({ error: 'Failed to restore database' });
  }
});

app.post('/api/db/backup/delete', (req, res) => {
  const { backupId } = req.body;
  if (!backupId) {
    res.status(400).json({ error: 'Missing backupId' });
    return;
  }
  try {
    const targetFolder = path.join(BACKUPS_DIR, backupId);
    if (!fs.existsSync(targetFolder)) {
      res.status(404).json({ error: 'Backup folder not found' });
      return;
    }
    
    fs.rmSync(targetFolder, { recursive: true, force: true });
    res.json({ success: true });
  } catch (error) {
    console.error('Error deleting database backup:', error);
    res.status(500).json({ error: 'Failed to delete database backup' });
  }
});

// API route: Send actual SMTP email or fallback with instructions
app.post('/api/send-email', async (req, res) => {
  const { to, subject, text, html } = req.body;

  if (!to) {
    res.status(400).json({ success: false, error: 'Recipient address (to) is required.' });
    return;
  }

  const currentDb = readDatabase();
  const smtpConfig = currentDb.smtpConfig || {};

  // Support dynamic database-backed values overriding .env parameters
  let host = smtpConfig.host || (process.env.SMTP_HOST ? process.env.SMTP_HOST.replace(/^["']|["']$/g, '').trim() : '');
  let port = smtpConfig.port || (process.env.SMTP_PORT ? process.env.SMTP_PORT.replace(/^["']|["']$/g, '').trim() : '587');
  let user = smtpConfig.user || (process.env.SMTP_USER ? process.env.SMTP_USER.replace(/^["']|["']$/g, '').trim() : '');
  let pass = smtpConfig.pass || (process.env.SMTP_PASS ? process.env.SMTP_PASS.replace(/^["']|["']$/g, '').trim() : '');
  let from = smtpConfig.from || (process.env.SMTP_FROM ? process.env.SMTP_FROM.replace(/^["']|["']$/g, '').trim() : 'American System <verification@americansystem.us>');

  // Auto-correct common SMTP host configuration typos (e.g. putting email address as host)
  if (host && (host.includes('@') || host.includes('gmail') || host.includes('outlook') || host.includes('yahoo')) && !host.startsWith('smtp.')) {
    if (host.includes('gmail.com')) {
      host = 'smtp.gmail.com';
    } else if (host.includes('outlook.com') || host.includes('hotmail.com') || host.includes('office365')) {
      host = 'smtp.office365.com';
    } else if (host.includes('yahoo.com')) {
      host = 'smtp.mail.yahoo.com';
    }
  }

  // Gmail App Passwords require no spaces (Google often represents them as space-separated e.g. "bbik ddsp tdqy gvaw")
  // Let's strip whitespace automatically to ensure 100% successful server-side logins
  if (host && host.includes('gmail.com') && pass) {
    pass = pass.replace(/\s+/g, '').trim();
  }

  const isConfigured = host && user && pass;

  if (!isConfigured) {
    // Graceful fallback for simulation if SMTP variables are not set yet
    console.warn('SMTP Environment variables are not set. Simulating mail transmission.');
    res.json({
      success: true,
      simulated: true,
      message: 'SMTP credentials not configured. Email simulated successfully.',
      details: {
        from,
        to,
        subject,
        text,
        info: 'Configure SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS in your environment to transition from simulated mode to dynamic real email distribution.'
      }
    });
    return;
  }

  try {
    const transporter = nodemailer.createTransport({
      host,
      port: parseInt(port),
      secure: port === '465', // true for 465, false for 587
      auth: {
        user,
        pass,
      },
      tls: {
        rejectUnauthorized: false
      }
    });

    const info = await transporter.sendMail({
      from,
      to,
      subject,
      text,
      html: html || text,
    });

    console.log(`SMTP Email successfully transmitted! MessageId: ${info.messageId}`);
    res.json({
      success: true,
      simulated: false,
      messageId: info.messageId,
    });
  } catch (error: any) {
    console.error('SMTP Mail Transmission Error:', error);
    let extraSuggestion = '';
    if (error.code === 'ETIMEDOUT' || error.code === 'ECONNRESET' || error.syscall === 'connect') {
      extraSuggestion = ' | Connection failed. Many local standard residential ISPs or cloud servers block outgoing ports 587 or 465. To bypass this, verify your router filters, configure port 465 with SSL, or double-check internet access.';
    } else if (error.code === 'EAUTH') {
      extraSuggestion = ' | Authentication rejected. If using Gmail, make sure you configure a 16-character App Password (bbik ddsp tdqy gvaw) rather than your standard recovery password.';
    }
    res.status(500).json({
      success: false,
      error: (error.message || 'SMTP service error') + extraSuggestion,
    });
  }
});

// Configure Vite middleware for development or serve custom build assets
async function mountViteMiddleware() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`American System Full-Stack Server running on port ${PORT}`);
  });
}

mountViteMiddleware();
