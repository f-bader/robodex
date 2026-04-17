import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import nodemailer from 'nodemailer';
import config from '../src/config';
import { createTestApp, createContact, type TestContext } from './helpers';
import { getDatabase } from '../src/models/database';
import { CronService } from '../src/services/cron.service';

describe('CronService email notifications', () => {
  let ctx: TestContext;
  let originalSmtp: typeof config.smtp;

  beforeAll(async () => {
    ctx = createTestApp();
    originalSmtp = config.smtp;

    await request(ctx.app).get('/api/auth/me');
    await createContact(ctx.app, {
      firstname: '<img src=x onerror=alert(1)>',
      lastname: 'Danger',
      last_contact: '2024-01-01',
      contact_frequency: 7,
      birthday: '1990-05-15',
    });

    const db = getDatabase();
    db.prepare(
      `UPDATE settings
       SET email_notifications_enabled = 1, smtp_user = ?
       WHERE user_id = 1`
    ).run('recipient@example.com');

    config.smtp = {
      host: 'smtp.example.com',
      port: 587,
      user: 'mailer@example.com',
      password: 'secret',
      from: 'Robodex <noreply@example.com>',
    };
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  afterAll(() => {
    config.smtp = originalSmtp;
    ctx.cleanup();
  });

  it('escapes HTML in contact names and enforces TLS on SMTP transport', async () => {
    const sendMail = vi.fn(async () => undefined);
    const createTransport = vi.spyOn(nodemailer, 'createTransport').mockReturnValue({
      sendMail,
    } as any);

    await CronService.sendEmailNotifications();

    expect(createTransport).toHaveBeenCalledWith(expect.objectContaining({
      secure: false,
      requireTLS: true,
      tls: expect.objectContaining({ minVersion: 'TLSv1.2' }),
    }));

    expect(sendMail).toHaveBeenCalledTimes(1);
    const message = sendMail.mock.calls[0][0];
    expect(message.html).toContain('&lt;img src=x onerror=alert(1)&gt; Danger');
    expect(message.html).not.toContain('<img src=x onerror=alert(1)> Danger');
  });
});
