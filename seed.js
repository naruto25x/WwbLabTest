require('dotenv').config({ quiet: true });

const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
const { faker } = require('@faker-js/faker');

const CATEGORIES = ['Electronics', 'Groceries', 'Clothing', 'Home & Garden', 'Toys', 'Sports', 'Books', 'Beauty'];

async function seed() {
  const connection = await mysql.createConnection({
    host: process.env.DB_HOST,
    port: process.env.DB_PORT,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    multipleStatements: true,
  });

  const sql = fs.readFileSync(path.join(__dirname, 'database.sql'), 'utf8');
  await connection.query(sql);
  await connection.query(`USE ${process.env.DB_NAME}`);
  await connection.query('TRUNCATE TABLE products');

  const usedCodes = new Set();
  const rows = [];

  while (rows.length < 30) {
    const code = faker.string.alphanumeric({ length: 8, casing: 'upper' });
    if (usedCodes.has(code)) continue;
    usedCodes.add(code);

    rows.push([
      faker.commerce.productName(),
      code,
      faker.helpers.arrayElement(CATEGORIES),
      faker.commerce.productDescription(),
      Number(faker.commerce.price({ min: 1, max: 999, dec: 2 })),
      faker.number.int({ min: 0, max: 500 }),
      faker.number.int({ min: 2015, max: 2026 }),
    ]);
  }

  await connection.query(
    'INSERT INTO products (product_name, product_code, category, description, price, stock_quantity, manufacture_year) VALUES ?',
    [rows]
  );

  const [[{ count }]] = await connection.query('SELECT COUNT(*) AS count FROM products');
  console.log(`Seeded products table. Total rows: ${count}`);

  await connection.end();
}

seed().catch((err) => {
  console.error('Seeding failed:', err);
  process.exit(1);
});
