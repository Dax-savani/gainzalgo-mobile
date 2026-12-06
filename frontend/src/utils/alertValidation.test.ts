import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  isValidDiscordWebhookUrl,
  isValidEmail,
  isValidHttpsUrl,
  maskDestinationUrl,
  validateDestinationUrl,
} from './alertValidation';

describe('alertValidation', () => {
  it('validates email addresses', () => {
    assert.equal(isValidEmail('user@example.com'), true);
    assert.equal(isValidEmail('bad'), false);
  });

  it('validates public HTTPS webhooks and rejects unsafe targets', () => {
    assert.equal(isValidHttpsUrl('https://example.com/hook'), true);
    assert.equal(isValidHttpsUrl('http://example.com/hook'), false);
    assert.equal(isValidHttpsUrl('https://user:pass@example.com/hook'), false);
    assert.equal(isValidHttpsUrl('https://127.0.0.1/hook'), false);
    assert.equal(isValidHttpsUrl('https://192.168.1.1/hook'), false);
  });

  it('validates Discord webhook URLs', () => {
    assert.equal(
      isValidDiscordWebhookUrl(
        'https://discord.com/api/webhooks/123/abc',
      ),
      true,
    );
    assert.equal(
      isValidDiscordWebhookUrl('https://example.com/api/webhooks/123/abc'),
      false,
    );
    assert.equal(
      validateDestinationUrl('discord', 'https://example.com/x'),
      'Enter a valid Discord webhook HTTPS URL.',
    );
  });

  it('masks destination URLs without exposing the full secret', () => {
    const masked = maskDestinationUrl(
      'https://discord.com/api/webhooks/1234567890/super-secret-token',
    );
    assert.match(masked, /discord\.com/);
    assert.equal(masked.includes('super-secret-token'), false);
  });
});
