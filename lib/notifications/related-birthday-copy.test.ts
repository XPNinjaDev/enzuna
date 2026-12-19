import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

import {
  relatedBirthdayContextLabel,
  relatedBirthdayNotificationCopy,
} from './related-birthday-copy';

test('relatedBirthdayNotificationCopy formats named reminders for each relationship', () => {
  assert.deepEqual(
    relatedBirthdayNotificationCopy({
      relatedName: 'Alex',
      relationship: 'partner',
      ownerDisplayName: 'Saida Mammadova',
      ownerFirstName: 'Saida',
    }),
    {
      title: "Alex's birthday today",
      body: "Saida's partner. A thoughtful moment to send a note.",
    },
  );

  assert.deepEqual(
    relatedBirthdayNotificationCopy({
      relatedName: 'Nora',
      relationship: 'parent',
      ownerDisplayName: 'Saida Mammadova',
    }),
    {
      title: "Nora's birthday today",
      body: "Saida's parent. Worth a quick message to Saida.",
    },
  );

  assert.deepEqual(
    relatedBirthdayNotificationCopy({
      relatedName: 'Eli',
      relationship: 'sibling',
      ownerDisplayName: 'Saida Mammadova',
    }),
    {
      title: "Eli's birthday today",
      body: "Saida's sibling. Worth a quick message to Saida.",
    },
  );

  assert.deepEqual(
    relatedBirthdayNotificationCopy({
      relatedName: 'Leo',
      relationship: 'kid',
      ownerDisplayName: 'Saida',
    }),
    {
      title: "Leo's birthday today",
      body: "Saida's kid. A sweet reason to check in with Saida.",
    },
  );

  assert.deepEqual(
    relatedBirthdayNotificationCopy({
      relatedName: 'Milo',
      relationship: 'pet',
      ownerDisplayName: 'Saida',
    }),
    {
      title: "Milo's birthday today",
      body: "Saida's pet. A fun excuse to say hi to Saida.",
    },
  );

  assert.deepEqual(
    relatedBirthdayNotificationCopy({
      relatedName: 'Sam',
      relationship: 'other',
      ownerDisplayName: 'Saida',
    }),
    {
      title: "Sam's birthday today",
      body: 'Close to Saida. A nice moment to check in with Saida.',
    },
  );
});

test('relatedBirthdayNotificationCopy handles blank names gracefully', () => {
  assert.deepEqual(
    relatedBirthdayNotificationCopy({
      relatedName: '   ',
      relationship: 'kid',
      ownerDisplayName: 'Saida',
    }),
    {
      title: "Saida's kid has a birthday today",
      body: 'A sweet reason to check in with Saida.',
    },
  );

  assert.deepEqual(
    relatedBirthdayNotificationCopy({
      relatedName: '',
      relationship: 'other',
      ownerDisplayName: 'Saida',
    }),
    {
      title: "Birthday in Saida's circle today",
      body: 'A nice moment to check in with Saida.',
    },
  );
});

test('relatedBirthdayContextLabel formats Today subtitle context cleanly', () => {
  assert.equal(relatedBirthdayContextLabel('partner', 'Saida'), "Saida's partner");
  assert.equal(relatedBirthdayContextLabel('parent', 'Saida'), "Saida's parent");
  assert.equal(relatedBirthdayContextLabel('sibling', 'Saida'), "Saida's sibling");
  assert.equal(relatedBirthdayContextLabel('kid', 'Saida'), "Saida's kid");
  assert.equal(relatedBirthdayContextLabel('pet', 'Saida'), "Saida's pet");
  assert.equal(relatedBirthdayContextLabel('other', 'Saida'), 'Connected to Saida');
});

function walkSourceFiles(dir: string, out: string[] = []): string[] {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkSourceFiles(full, out);
    } else if (/\.(ts|tsx)$/.test(entry.name) && !entry.name.endsWith('.test.ts')) {
      out.push(full);
    }
  }
  return out;
}

test('shipped app source contains no em dashes', () => {
  const repoRoot = path.resolve(process.cwd());
  const dirs = ['app', 'components', 'constants', 'lib'];
  const matches: string[] = [];

  for (const dir of dirs) {
    for (const file of walkSourceFiles(path.join(repoRoot, dir))) {
      const content = fs.readFileSync(file, 'utf8');
      if (content.includes('\u2014')) {
        matches.push(path.relative(repoRoot, file));
      }
    }
  }

  assert.deepEqual(matches, []);
});
