#!/usr/bin/env node
import bcrypt from 'bcrypt';
import Database from 'better-sqlite3';
import path from 'path';

const args = process.argv.slice(2);
const newPassword = args[0];

if (!newPassword) {
  console.error('Usage: npm run recover -- <new-password>');
  console.error('Example: npm run recover -- MyNewSecurePassword123');
  process.exit(1);
}

const dbPath = process.env.DATABASE_PATH || path.join(__dirname, '../../../data/robodex.db');

try {
  const db = new Database(dbPath);
  
  // Hash the new password
  const passwordHash = bcrypt.hashSync(newPassword, 12);
  
  // Update the user's password and re-enable password auth
  const updateResult = db.prepare(`
    UPDATE users 
    SET password_hash = ?, password_disabled = 0
    WHERE id = 1
  `).run(passwordHash);
  
  if (updateResult.changes === 0) {
    console.error('❌ No user found to reset. Setup may not be complete.');
    process.exit(1);
  }
  
  // Count and clear all passkeys
  const passkeyCount = db.prepare('SELECT COUNT(*) as count FROM passkeys WHERE user_id = 1')
    .get() as { count: number };
  db.prepare('DELETE FROM passkeys WHERE user_id = 1').run();
  
  // Count and clear all sessions
  const sessionCount = db.prepare('SELECT COUNT(*) as count FROM sessions WHERE user_id = 1')
    .get() as { count: number };
  db.prepare('DELETE FROM sessions WHERE user_id = 1').run();
  
  db.close();
  
  console.log('✅ Password reset successfully!');
  console.log(`   - All passkeys removed (${passkeyCount.count} passkey(s))`);
  console.log(`   - All sessions cleared (${sessionCount.count} session(s))`);
  console.log('   - Password authentication re-enabled');
  console.log('');
  console.log('⚠️  Next steps:');
  console.log('   1. Log in with your new password');
  console.log('   2. Set up passkeys again for secure authentication');
  console.log('   3. Password login will be disabled after passkey setup');
  
} catch (error) {
  console.error('❌ Error resetting password:', error);
  process.exit(1);
}
