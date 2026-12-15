import bcrypt from 'bcryptjs';
import { pool } from '../config/db.js';
import { env } from '../config/env.js';
import { slugify } from '../lib/utils.js';

const categories = ['Laptops', 'Motherboards', 'Screens'];

async function run() {
  if (env.ADMIN_EMAIL && env.ADMIN_PASSWORD) {
    const hash = await bcrypt.hash(env.ADMIN_PASSWORD, 12);
    await pool.query(
      `INSERT INTO users (name,email,phone,password_hash,role) VALUES ('Admin',$1,NULL,$2,'admin')
       ON CONFLICT (lower(email)) DO UPDATE SET password_hash=EXCLUDED.password_hash, role='admin'`,
      [env.ADMIN_EMAIL.toLowerCase(), hash]);
    console.log('Admin user ready:', env.ADMIN_EMAIL);
  } else {
    console.log('ADMIN_EMAIL / ADMIN_PASSWORD not set: skipping admin creation');
  }

  for (const name of categories) {
    await pool.query('INSERT INTO categories (name,slug) VALUES ($1,$2) ON CONFLICT (slug) DO NOTHING', [name, slugify(name)]);
  }

}

run().catch((e) => { console.error(e); process.exitCode = 1; }).finally(() => pool.end());
