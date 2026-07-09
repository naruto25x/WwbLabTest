require('dotenv').config({ quiet: true });

const express = require('express');
const { engine } = require('express-handlebars');
const path = require('path');
const fs = require('fs');
const mysql = require('mysql2/promise');
const methodOverride = require('method-override');

const { router: productsRouter, pool } = require('./products');

const app = express();
const PORT = process.env.PORT || 3000;

async function initSchema() {
  const sql = fs.readFileSync(path.join(__dirname, 'database.sql'), 'utf8');
  const connection = await mysql.createConnection({
    host: process.env.DB_HOST,
    port: process.env.DB_PORT,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    multipleStatements: true,
  });
  try {
    await connection.query(sql);
  } finally {
    await connection.end();
  }
}

app.engine('handlebars', engine({ defaultLayout: 'main' }));
app.set('view engine', 'handlebars');
app.set('views', path.join(__dirname, 'views'));

app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(methodOverride('_method'));

app.get('/', async (req, res, next) => {
  try {
    const [[{ count }]] = await pool.query('SELECT COUNT(*) AS count FROM products');
    res.render('home', { title: 'Home', productCount: count });
  } catch (err) {
    next(err);
  }
});

app.use('/products', productsRouter);

app.use((req, res) => {
  res.status(404).render('home', { title: 'Not Found' });
});

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).send('Something went wrong.');
});

initSchema()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`Server running at http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error('Unable to initialize database:', err);
  });
