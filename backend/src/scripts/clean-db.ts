#!/usr/bin/env node
import Database from 'better-sqlite3';
import path from 'path';

const dbPath = process.env.DATABASE_PATH || path.join(__dirname, '../../data/robodex.db');

try {
  const db = new Database(dbPath);
  
  console.log('🧹 Cleaning database...');
  
  // Delete all data in correct order (respecting foreign keys)
  db.prepare('DELETE FROM contact_tags').run();
  db.prepare('DELETE FROM contact_attributes').run();
  db.prepare('DELETE FROM contact_events').run();
  db.prepare('DELETE FROM notes').run();
  db.prepare('DELETE FROM events').run();
  db.prepare('DELETE FROM contacts').run();
  db.prepare('DELETE FROM tags').run();
  db.prepare('DELETE FROM personal_attributes').run();
  db.prepare('DELETE FROM notification_queue').run();
  db.prepare('DELETE FROM backups').run();
  db.prepare('DELETE FROM sessions').run();
  db.prepare('DELETE FROM passkeys').run();
  db.prepare('DELETE FROM settings').run();
  db.prepare('DELETE FROM users').run();
  
  db.close();
  
  console.log('✅ Database cleaned successfully!');
  console.log('   - All users removed');
  console.log('   - All passkeys removed');
  console.log('   - All sessions removed');
  console.log('   - All contacts and related data removed');
  console.log('');
  console.log('You can now run the setup wizard again.');
  
} catch (error) {
  console.error('❌ Error cleaning database:', error);
  process.exit(1);
}
