'use strict';

/**
 * SocialVerse — Administrator-Only QA Test Accounts Provisioning Script
 * --------------------------------------------------------------------------
 * Run LOCALLY ONLY when you want to create the 5 persistent fictional QA
 * accounts in Supabase Auth + PostgreSQL for internship evaluation.
 *
 * Security rules:
 *   • NEVER hardcodes passwords (generates random strong passwords at runtime).
 *   • Reads SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY strictly from backend/.env.
 *   • Saves credentials ONLY to gitignored `backend/.qa-credentials.local.txt`
 *     for private handoff to internship evaluators.
 *   • Never commit `.qa-credentials.local.txt` or `backend/.env` to GitHub.
 *
 * Usage (PowerShell):
 *   cd D:\CodeAlpha_Internship\CodeAlpha_SocialVerse\backend
 *   node scripts/seed-qa-accounts.js
 */

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const dotenv = require('dotenv');
const { createClient } = require('@supabase/supabase-js');

dotenv.config({ path: path.resolve(__dirname, '../.env') });

const SUPABASE_URL = (process.env.SUPABASE_URL || '').trim();
const SERVICE_ROLE_KEY = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
const EMAIL_DOMAIN = (process.env.QA_EMAIL_DOMAIN || 'socialverse-qa.net').trim();

if (!SUPABASE_URL || SUPABASE_URL.includes('your-project-ref')) {
  console.error('ERROR: SUPABASE_URL is missing in backend/.env');
  process.exit(1);
}
if (!SERVICE_ROLE_KEY || SERVICE_ROLE_KEY.includes('your_supabase_') || SERVICE_ROLE_KEY.length < 20) {
  console.error(
    'ERROR: SUPABASE_SERVICE_ROLE_KEY is not set in backend/.env.\n' +
    'This admin-only script needs the Supabase Service Role / Secret key temporarily\n' +
    'to create pre-verified QA test accounts via auth.admin.createUser().\n' +
    'After running this script, you may remove SUPABASE_SERVICE_ROLE_KEY from backend/.env.'
  );
  process.exit(1);
}

const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false }
});

const QA_ACCOUNTS = [
  {
    key: 'EVALUATOR_1',
    evaluator: true,
    email: `saikiran@${EMAIL_DOMAIN}`,
    name: 'Sai Kiran',
    handle: 'qa_saikiran',
    bio: 'Test Account • Full-stack developer sharing coding setups.',
    location: 'Hyderabad, TS',
    isPrivate: true,
    post: {
      category: 'Technology',
      image: 'assets/images/posts/college-hackathon.jpg',
      caption: 'Test Account post — 24-hour college hackathon demo complete! 🚀',
      hashtags: ['hackathon', 'telugutech', 'qa']
    }
  },
  {
    key: 'EVALUATOR_2',
    evaluator: true,
    email: `anusha@${EMAIL_DOMAIN}`,
    name: 'Anusha',
    handle: 'qa_anusha',
    bio: 'Test Account • Slow mornings, reading shelves & minimalist living.',
    location: 'Hyderabad, TS',
    isPrivate: true,
    post: {
      category: 'Lifestyle',
      image: 'assets/images/posts/lifestyle-shelf.jpg',
      caption: 'Test Account post — Calm weekend reading shelf ✨📚',
      hashtags: ['lifestyle', 'minimalism', 'qa']
    }
  },
  {
    key: 'QA_3',
    evaluator: false,
    email: `karthik@${EMAIL_DOMAIN}`,
    name: 'Karthik',
    handle: 'qa_karthik',
    bio: 'Test Account • Night cityscapes & Telugu festival photography.',
    location: 'Tirupati, AP',
    isPrivate: false,
    post: {
      category: 'Travel',
      image: 'assets/images/posts/hyd-charminar-night.jpg',
      caption: 'Test Account post — Charminar night lights ✨',
      hashtags: ['hyderabad', 'charminar', 'qa']
    }
  },
  {
    key: 'QA_4',
    evaluator: false,
    email: `sravani@${EMAIL_DOMAIN}`,
    name: 'Sravani',
    handle: 'qa_sravani',
    bio: 'Test Account • Travel explorer around Araku Valley & Vijayawada.',
    location: 'Vijayawada, AP',
    isPrivate: true,
    post: {
      category: 'Travel',
      image: 'assets/images/posts/araku-misty-hills.jpg',
      caption: 'Test Account post — Araku Valley morning mist & cool breeze 🌫️💚',
      hashtags: ['araku', 'travel', 'qa']
    }
  },
  {
    key: 'QA_5',
    evaluator: false,
    email: `harsha@${EMAIL_DOMAIN}`,
    name: 'Harsha',
    handle: 'qa_harsha',
    bio: 'Test Account • AI/ML student, hackathon builder & clean workspace enthusiast.',
    location: 'Guntur, AP',
    isPrivate: false,
    post: {
      category: 'Technology',
      image: 'assets/images/posts/tech-bright-desk.jpg',
      caption: 'Test Account post — Clean morning desk setup for AI/ML coding 💻',
      hashtags: ['aiml', 'desksetup', 'qa']
    }
  }
];

function generatePassword() {
  return `Sv!${crypto.randomBytes(10).toString('base64url')}9`;
}

async function findExistingUserByEmail(email) {
  const { data, error } = await admin.auth.admin.listUsers({ perPage: 200 });
  if (error) throw error;
  return (data.users || []).find(u => u.email?.toLowerCase() === email.toLowerCase()) || null;
}

async function main() {
  const credentials = [];

  for (const acc of QA_ACCOUNTS) {
    const password = generatePassword();
    let user = await findExistingUserByEmail(acc.email);

    if (!user) {
      const { data, error } = await admin.auth.admin.createUser({
        email: acc.email,
        password,
        email_confirm: true,
        user_metadata: { name: acc.name, handle: acc.handle }
      });
      if (error) throw new Error(`Failed creating ${acc.email}: ${error.message}`);
      user = data.user;
      console.log(`CREATED  ${acc.handle} (${acc.email})`);
    } else {
      const { error } = await admin.auth.admin.updateUserById(user.id, { password, email_confirm: true });
      if (error) throw new Error(`Failed resetting password for ${acc.email}: ${error.message}`);
      console.log(`UPDATED  ${acc.handle} (${acc.email})`);
    }

    // Ensure profile exists with exact QA details
    const { error: pErr } = await admin
      .from('profiles')
      .upsert({
        id: user.id,
        name: acc.name,
        handle: acc.handle,
        bio: acc.bio,
        location: acc.location,
        is_private: acc.isPrivate
      }, { onConflict: 'id' });
    if (pErr) throw new Error(`Profile upsert failed for ${acc.handle}: ${pErr.message}`);

    // Seed 1 sample post per QA profile if none exists yet
    const { data: existingPosts } = await admin
      .from('posts')
      .select('id')
      .eq('author_id', user.id)
      .limit(1);

    if (!existingPosts || existingPosts.length === 0) {
      const { error: postErr } = await admin.from('posts').insert({
        author_id: user.id,
        category: acc.post.category,
        image_url: acc.post.image,
        caption: acc.post.caption,
        hashtags: acc.post.hashtags
      });
      if (postErr) throw new Error(`Sample post insert failed for ${acc.handle}: ${postErr.message}`);
    }

    credentials.push({
      key: acc.key,
      evaluator: acc.evaluator,
      name: acc.name,
      handle: acc.handle,
      email: acc.email,
      password,
      isPrivate: acc.isPrivate
    });
  }

  const outPath = path.resolve(__dirname, '../.qa-credentials.local.txt');
  const lines = [
    'SocialVerse — Private QA & Evaluator Test Credentials',
    'DO NOT COMMIT THIS FILE TO GITHUB OR SHARE PUBLICLY.',
    `Generated: ${new Date().toISOString()}`,
    '',
    '=== DEDICATED EVALUATOR ACCOUNTS (2) ===',
    ...credentials.filter(c => c.evaluator).map(c =>
      `${c.key}: ${c.name} (@${c.handle}) | Private: ${c.isPrivate}\n  Email: ${c.email}\n  Password: ${c.password}\n`
    ),
    '=== ADDITIONAL QA ACCOUNTS (3) ===',
    ...credentials.filter(c => !c.evaluator).map(c =>
      `${c.key}: ${c.name} (@${c.handle}) | Private: ${c.isPrivate}\n  Email: ${c.email}\n  Password: ${c.password}\n`
    )
  ];

  fs.writeFileSync(outPath, lines.join('\n'), { encoding: 'utf8', mode: 0o600 });
  console.log(`\nDone! 5 QA accounts ready in Supabase.`);
  console.log(`Credentials saved privately to: ${outPath} (gitignored).`);
}

main().catch(err => {
  console.error('SEED FAILED:', err.message);
  process.exit(1);
});
